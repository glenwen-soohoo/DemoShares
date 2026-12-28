// 花瓣飄落；手指或滑鼠碰到附近會被撥開。收到 quality low 就減半。
(function () {
  var c = document.getElementById('c'), x = c.getContext('2d'), W, H, list = [], n = innerWidth < 768 ? 24 : 48, last = 0, paused = false;
  var COLORS = ['#f4a9b8', '#f7c1cb', '#ee8fa3'];
  function size() { var d = Math.min(devicePixelRatio || 1, 1.5); W = innerWidth; H = innerHeight; c.width = W * d; c.height = H * d; x.setTransform(d, 0, 0, d, 0, 0); }
  function make(top) { return { x: Math.random() * W, y: top ? -20 : Math.random() * H, r: 6 + Math.random() * 5, v: 28 + Math.random() * 34, a: Math.random() * 6, s: .6 + Math.random(), px: 0, py: 0, k: COLORS[Math.random() * 3 | 0] }; }
  size(); addEventListener('resize', size);
  for (var i = 0; i < n; i++) list.push(make());
  function push(p) {
    var far = p.type === 'down' ? 140 : 70, power = p.type === 'down' ? 420 : 160;
    list.forEach(function (f) {
      var dx = f.x - p.x, dy = f.y - p.y, d = Math.hypot(dx, dy) || 1;
      if (d < far) { f.px += dx / d * power * (1 - d / far); f.py += dy / d * power * (1 - d / far); }
    });
  }
  GBCanvas.on('pointer', function (p) { if (p.type === 'move' || p.type === 'down') push(p); });
  GBCanvas.on('quality', function () { list.length = Math.ceil(n / 2); });
  GBCanvas.on('pause', function () { paused = true; });
  GBCanvas.on('resume', function () { if (paused) { paused = false; last = 0; requestAnimationFrame(draw); } });
  function draw(t) {
    if (paused) return;
    var dt = last ? Math.min(.05, (t - last) / 1000) : 0; last = t;
    x.clearRect(0, 0, W, H);
    list.forEach(function (f, i) {
      f.a += dt * f.s; f.x += (Math.sin(f.a) * 18 + f.px) * dt; f.y += (f.v + f.py) * dt; f.px *= 1 - 3 * dt; f.py *= 1 - 3 * dt;
      if (f.y > H + 20 || f.x < -60 || f.x > W + 60) list[i] = make(true);
      x.save(); x.translate(f.x, f.y); x.rotate(f.a); x.scale(1, .55 + .35 * Math.sin(f.a * 1.7));
      x.fillStyle = f.k; x.beginPath(); x.moveTo(0, -f.r); x.quadraticCurveTo(f.r, -f.r * .4, 0, f.r); x.quadraticCurveTo(-f.r, -f.r * .4, 0, -f.r); x.fill(); x.restore();
    });
    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
})();
