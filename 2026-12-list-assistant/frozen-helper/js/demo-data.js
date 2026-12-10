/* demo 專用，正式活動頁沒有這支。
   1. 冷凍超市商品 API 只開放 greenbox.tw 讀取，demo 站讀不到，改讀同資料夾的快照 data/products.json（2026-12-10 存）
   2. 商品卡「看商品」是站內相對路徑，在 demo 站會找不到頁，點的時候補成正式站網址
   app.js、content.js、style.css 都是正式站 frozen-helper 的原檔，沒有改 */
(function () {
  var API = 'https://gb-product.azurewebsites.net/api/Product/category/7/list';
  var realFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : (input && input.url) || '';
    if (url === API) return realFetch('data/products.json');
    return realFetch(input, init);
  };
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a.go');
    if (!a) return;
    var href = a.getAttribute('href') || '';
    if (href.charAt(0) === '/') a.setAttribute('href', 'https://greenbox.tw' + href);
  }, true);
})();
