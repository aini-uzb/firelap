// Ctrl+A, Ctrl+C, Ctrl+V в полях входа. Буфер владельца не трогаем: только вставляем и смотрим, пришло ли что-нибудь, само содержимое не пишем
(async () => {
  const { g, $, w, say, yes, end } = (await import('./check/qa_lib.js')).qa(), { Acc } = await import(new URL('account.js', location.href).href);
  Acc.name = ''; g.UX.account(); await w(500); const [a, b] = document.querySelectorAll('#acc input'); let got = 0, eaten = 0;
  addEventListener('paste', e => (got += (e.clipboardData?.getData('text') || '').length ? 1 : 0)); addEventListener('keydown', e => (eaten += e.defaultPrevented ? 1 : 0));
  for (const i of [a, b]) { i.focus(); i.value = ''; const n = got; await snap('ctrl:V'); await w(150); say(got > n ? 'вставилось, поле заполнено: ' + (i.value.length > 0) : 'в буфере сейчас нет текста'); if (got > n) yes('вставка попала в поле', i.value.length > 0); i.value = ''; }
  a.value = 'abc'; a.focus(); await snap('ctrl:A'); await w(80); yes('Ctrl+A выделяет', a.selectionEnd - a.selectionStart == 3); yes('клавиши с Ctrl не съедены', eaten == 0); a.value = ''; g.UX.accClose(); return end();
})();
