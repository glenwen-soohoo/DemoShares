/* 拉霸轉輪的圖案換成圖片。
   ldp/js/data.js 的 SYMBOLS 每個圖案都有一個 img 欄位，留空就用 emoji；這支在 data.js 之後、main.js 之前載入，
   把七個圖案的 img 填上圖檔路徑，轉輪、賠率表、中獎彈窗就會一起換成圖。
   路徑寫完整的字串，不要用程式拼：活動頁系統上傳時要對得到每一張圖。圖是 .webp（JS 載入的圖系統不會轉檔）。
   正式做的時候直接把路徑填進 data.js 的 img 欄位就好，這支可以不要。 */
(function () {
  var S = window.CNY_DATA && window.CNY_DATA.SYMBOLS;
  if (!S) return;
  var IMG = {
    goat:       'img/art/sym-goat.webp',
    orange:     'img/art/sym-orange.webp',
    apple:      'img/art/sym-apple.webp',
    strawberry: 'img/art/sym-strawberry.webp',
    pineapple:  'img/art/sym-pineapple.webp',
    lantern:    'img/art/sym-lantern.webp',
    redpacket:  'img/art/sym-redpacket.webp'
  };
  Object.keys(IMG).forEach(function (key) {
    if (S[key]) S[key].img = IMG[key];
  });
})();
