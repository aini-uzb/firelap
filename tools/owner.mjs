// Аккаунт владельца: придумывает пароль, пишет его отпечаток в game/owner.js, а сам пароль в файл рядом с папкой проекта (в игру и установщик он не попадает).
// Запуск: node tools/owner.mjs [логин]
import { webcrypto as C } from 'node:crypto';
import { writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), show = process.argv[2] || 'Boss', out = path.join(root, '..', 'Мой аккаунт.txt');
if (existsSync(out)) { console.log('Файл с паролем уже есть, ничего не меняю:', out); process.exit(0); }
const hex = b => [...new Uint8Array(b)].map(v => v.toString(16).padStart(2, '0')).join(''), rnd = n => C.getRandomValues(new Uint32Array(1))[0] % n;
const W = 'turbo nitro asphalt engine piston racer rocket thunder comet drift chrome garage'.split(' '), pw = [W[rnd(12)], W[rnd(12)], 1000 + rnd(9000), W[rnd(12)]].join('-'), s = C.getRandomValues(new Uint8Array(16));
const k = await C.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']), b = await C.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: s, iterations: 310000 }, k, 256), h = await C.subtle.digest('SHA-256', b);
writeFileSync(path.join(root, 'game', 'owner.js'), `// Отпечаток пароля владельца, сам пароль отсюда не узнать. Пишет tools/owner.mjs\nexport const OWNER = { n: '${show.toLowerCase()}', show: '${show}', s: '${hex(s)}', h: '${hex(h)}' };\n`);
writeFileSync(out, `Твой аккаунт в игре «Полный круг»\r\n\r\nЛогин: ${show}\r\nПароль: ${pw}\r\n\r\nВойди один раз, игра запомнит. Денег на этом аккаунте всегда сколько хочешь.\r\nПароль можно сменить в игре: главное меню, «Аккаунт».\r\nНикому не давай этот файл.\r\n`, 'utf8');
console.log('Готово. Пароль в файле', out);
