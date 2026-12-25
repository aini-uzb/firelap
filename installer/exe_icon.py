"""Меняет значок внутри программы (его видно в проводнике). python installer/exe_icon.py что.exe куда.exe
Правит копию: запущенную игру Windows менять не даёт. Значок берёт из installer/icon.ico"""
import ctypes, os, shutil, struct, sys
from ctypes import wintypes as W
sys.stdout.reconfigure(encoding='utf8'); K = ctypes.WinDLL('kernel32', use_last_error=True); D = os.path.dirname(os.path.abspath(__file__)); src, dst = sys.argv[1:3]
K.LoadLibraryExW.restype = W.HMODULE; K.LoadLibraryExW.argtypes = [W.LPCWSTR, W.HANDLE, W.DWORD]; K.FreeLibrary.argtypes = [W.HMODULE]
K.BeginUpdateResourceW.restype = W.HANDLE; K.BeginUpdateResourceW.argtypes = [W.LPCWSTR, W.BOOL]; K.UpdateResourceW.argtypes = [W.HANDLE, ctypes.c_void_p, ctypes.c_void_p, W.WORD, ctypes.c_char_p, W.DWORD]; K.EndUpdateResourceW.argtypes = [W.HANDLE, W.BOOL]
N = ctypes.WINFUNCTYPE(W.BOOL, W.HMODULE, ctypes.c_void_p, ctypes.c_void_p, ctypes.c_void_p); G = ctypes.WINFUNCTYPE(W.BOOL, W.HMODULE, ctypes.c_void_p, ctypes.c_void_p, W.WORD, ctypes.c_void_p)
K.EnumResourceNamesW.argtypes = [W.HMODULE, ctypes.c_void_p, N, ctypes.c_void_p]; K.EnumResourceLanguagesW.argtypes = [W.HMODULE, ctypes.c_void_p, ctypes.c_void_p, G, ctypes.c_void_p]
def have(path):
    """какие значки уже лежат внутри: [(вид, имя, язык)]"""
    h = K.LoadLibraryExW(path, None, 2); out = []
    for t in (3, 14):
        names = []; K.EnumResourceNamesW(h, t, N(lambda m, ty, n, p: names.append(n if n < 65536 else ctypes.wstring_at(n)) or 1), None)
        for n in names:
            nm = n if isinstance(n, int) else ctypes.cast(ctypes.c_wchar_p(n), ctypes.c_void_p).value; K.EnumResourceLanguagesW(h, t, nm, G(lambda m, ty, q, l, p: out.append((t, n, l)) or 1), None)
    K.FreeLibrary(h); return out
old = have(src); print('было:', [(t, n, l) for t, n, l in old if t == 14], 'картинок', sum(t == 3 for t, *_ in old))
ico = open(f'{D}/icon.ico', 'rb').read(); cnt = struct.unpack('<HHH', ico[:6])[2]; E = [struct.unpack('<BBBBHHII', ico[6 + i * 16:22 + i * 16]) for i in range(cnt)]
shutil.copyfile(src, dst); h = K.BeginUpdateResourceW(dst, False); assert h, ctypes.get_last_error()
ptr = lambda n: n if isinstance(n, int) else ctypes.cast(ctypes.c_wchar_p(n), ctypes.c_void_p).value
grp = [(n, l) for t, n, l in old if t == 14] or [(1, 1033)]; name, lang = grp[0]
for t, n, l in old:
    if t == 3: assert K.UpdateResourceW(h, 3, ptr(n), l, None, 0), ctypes.get_last_error()
for i, e in enumerate(E): b = ico[e[7]:e[7] + e[6]]; assert K.UpdateResourceW(h, 3, i + 1, lang, b, len(b)), ctypes.get_last_error()
g = struct.pack('<HHH', 0, 1, cnt) + b''.join(struct.pack('<BBBBHHIH', *e[:7], i + 1) for i, e in enumerate(E)); assert K.UpdateResourceW(h, 14, ptr(name), lang, g, len(g)), ctypes.get_last_error()
assert K.EndUpdateResourceW(h, False), ctypes.get_last_error(); print('стало:', [q for q in have(dst) if q[0] == 14], 'картинок', cnt, os.path.getsize(dst) // 1024 // 1024, 'МБ')
# имя программы в свойствах файла и в диспетчере задач: длина строки та же, хвост занят нулями
b = open(dst, 'rb').read(); a = 'Полный круг'.encode('utf-16le'); n = b.count(a)
if n: b = b.replace(a, 'FIRELAP'.encode('utf-16le').ljust(len(a), b'\0')); open(dst, 'wb').write(b)
print('имя исправлено, мест:', n)
