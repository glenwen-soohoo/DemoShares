// 每一格故意佔住 60 毫秒，收到減量要求也不理會，用來確認畫布抓得到
requestAnimationFrame(function f() { var end = performance.now() + 60; while (performance.now() < end) {} requestAnimationFrame(f); });
