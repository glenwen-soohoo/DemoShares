// 平常待機；點一下就歡呼一次再回到待機。滑鼠移上去會放大一點。
(function () {
  var img = document.getElementById('babyfood'), CHEER_MS = 90 * 80, cheer = null, url = null, timer = 0;
  // 動圖要從第一格重播，得換一個新網址；先抓成 blob 就不用每點一次重新下載
  fetch('cheer.webp').then(function (r) { return r.blob(); }).then(function (b) { cheer = b; }).catch(function () {});
  GBCanvas.on('pointer', function (p) {
    if (p.type === 'enter') img.classList.add('is-hover');
    if (p.type === 'leave') img.classList.remove('is-hover');
    if (p.type !== 'click') return;
    clearTimeout(timer);
    if (url) URL.revokeObjectURL(url);
    url = cheer ? URL.createObjectURL(cheer) : null;
    img.src = url || 'cheer.webp';
    timer = setTimeout(function () { img.src = 'idle.webp'; }, CHEER_MS);
    GBCanvas.request('demo.clicked');
  });
})();
