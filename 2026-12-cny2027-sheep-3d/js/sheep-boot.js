// 新增：本次需求。羊晚一點出場，讓主視覺先出來。
// 羊的程式加 3D 套件約 250KB（壓縮後），跟主視覺底圖同時下載會互相搶，手機上主視覺就晚出來。
// 所以先等主視覺底圖載完（最多等 2.5 秒），再載羊；羊站好位置才淡入（js/sheep-walk.js）。
// 羊的程式一層引一層（sheep.js 引 three.module，three.module 再引 three.core），這裡三個一起抓，不用排隊。
// 改 sheep.js、sheep-walk.js 時，下面的版本號要跟著換，瀏覽器才不會拿舊的。
const hero = document.querySelector('.hero');
const bg = hero && getComputedStyle(hero).backgroundImage.match(/url\(["']?([^"')]+)["']?\)/);
const heroShown = new Promise((resolve) => {
  if (!bg) { resolve(); return; }
  const im = new Image();
  im.onload = im.onerror = resolve;
  im.src = bg[1];
});
await Promise.race([heroShown, new Promise((resolve) => setTimeout(resolve, 2500))]);

await Promise.all([
  import('../vendor/three.core.min.js'),
  import('../vendor/three.module.min.js'),
  import('./sheep-glyphs.js'),
]);
await import('./sheep.js?v=20261214f');
await import('./sheep-walk.js?v=20261215b');
