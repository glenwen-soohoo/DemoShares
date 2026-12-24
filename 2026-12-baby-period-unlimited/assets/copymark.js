/* 把畫面上要等家提供或確認的文字框起來，僅供預覽。
   元素掛 data-copy="編號"，編號對應 copy-templates(new).html。情境面板可以關掉。 */
document.addEventListener('DOMContentLoaded', function () {
  var KEY = 'baby-period-copymark', on = true;
  try { on = sessionStorage.getItem(KEY) !== '0'; } catch (x) { /* 不能存就用預設 */ }
  var css = document.createElement('style');
  css.textContent =
    'body.is-new.cpm [data-copy]{outline:2px dashed #c77d0a;outline-offset:4px;position:relative}' +
    'body.is-new.cpm [data-copy]::before{content:"文案 " attr(data-copy) "｜等家確認";position:absolute;right:0;top:-16px;z-index:3;padding:0 8px;border-radius:4px;background:#c77d0a;color:#fff;font:700 12px/20px "Noto Sans TC","Microsoft JhengHei",sans-serif;white-space:nowrap}' +
    /* 選有期數時，扣款日說明是現在的文字，不用確認 */
    'body.is-new.cpm [data-copy]:has(#mentionUnlimited[hidden]){outline:0}body.is-new.cpm [data-copy]:has(#mentionUnlimited[hidden])::before{content:none}' +
    '.devp .cpb{padding:8px 12px 0}body.is-now .devp .cpb{display:none}.devp .cpb label{display:block;margin:0;font-weight:400;cursor:pointer;color:inherit}.devp .cpb input{margin:0 8px 0 0;vertical-align:middle}';
  document.head.appendChild(css);
  var bar = document.querySelector('.devp .vsw'); if (!bar) return;
  var d = document.createElement('div'); d.className = 'cpb';
  d.innerHTML = '<label><input type="checkbox">標出等家要確認的文案</label><a href="copy-templates(new).html">看全部文案與信件模板</a>';
  bar.after(d);
  var i = d.querySelector('input'); i.checked = on;
  function draw() { document.body.classList.toggle('cpm', i.checked); }
  i.addEventListener('change', function () { draw(); try { sessionStorage.setItem(KEY, i.checked ? '1' : '0'); } catch (x) { /* 同上 */ } });
  draw();
});
