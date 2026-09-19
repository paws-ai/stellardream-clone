/* ============================================================
   XSTAR-STYLE STARFIELD ENGINE
   Faithful port of xstar88.com's canvas starfield:
   - twinkling stars with periodic flashes + diffraction spikes
   - shooting stars spawning from all 4 edges (warm/cool hues)
   - warm nebula vignette
   - respects prefers-reduced-motion (static render)
   Usage: <canvas class="starfield"></canvas>
   ============================================================ */
(function () {
  var canvas = document.querySelector("canvas.starfield");
  if (!canvas) return;
  var ctx = canvas.getContext("2d");
  if (!ctx) return;

  var REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var DPR = Math.min(2, window.devicePixelRatio || 1);
  var W = 0, H = 0;
  var stars = [];
  var meteors = [];
  var raf = null;

  function resize() {
    var rect = canvas.getBoundingClientRect();
    W = rect.width > 50 ? rect.width : window.innerWidth;
    H = rect.height > 50 ? rect.height : window.innerHeight;
    canvas.width = Math.floor(W * DPR);
    canvas.height = Math.floor(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }

  function makeStars() {
    var count = Math.max(60, Math.min(140, Math.floor((W * H) / 16000)));
    stars = Array(count).fill(0).map(function () {
      return {
        x: Math.random() * W,
        y: Math.random() * H,
        // 85% small faint stars, 15% larger bright ones
        r: Math.random() > 0.85 ? 1.6 * Math.random() + 0.8 : 0.9 * Math.random() + 0.3,
        vx: (Math.random() - 0.5) * 0.04,
        vy: (Math.random() - 0.5) * 0.04,
        tw: Math.random() * Math.PI * 2,
        ph: 0.4 + 1.6 * Math.random(),
        flashAt: performance.now() + Math.random() * 3000,
        flashDur: 220 + 280 * Math.random()
      };
    });
  }

  function spawnMeteor(now) {
    var speed = 5.4 + 2.4 * Math.random(); // 0.9-1.6 × 6
    var spread = Math.PI * 0.6; // ±30° around heading
    var x, y, heading;
    switch (Math.floor(4 * Math.random())) {
      case 0: x = Math.random() * W; y = -20; heading = Math.PI / 2; break;          // top
      case 1: x = W + 20; y = Math.random() * H; heading = Math.PI; break;           // right
      case 2: x = Math.random() * W; y = H + 20; heading = -Math.PI / 2; break;      // bottom
      default: x = -20; y = Math.random() * H; heading = 0; break;                   // left
    }
    var angle = heading + (Math.random() - 0.5) * spread;
    meteors.push({
      x: x, y: y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0,
      maxLife: 1700 + 900 * Math.random(),
      hue: Math.random() > 0.3 ? "warm" : "cool",
      born: now
    });
  }

  var lastSpawn = 0;
  function frame(now) {
    // nebula wash
    var g = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * 0.8);
    g.addColorStop(0, "rgba(80, 30, 0, 0.05)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // stars
    for (var i = 0; i < stars.length; i++) {
      var a = stars[i];
      a.x += a.vx; a.y += a.vy;
      if (a.x < -2) a.x = W + 2; else if (a.x > W + 2) a.x = -2;
      if (a.y < -2) a.y = H + 2; else if (a.y > H + 2) a.y = -2;

      var t = 0.5 + 0.5 * Math.sin(0.001 * now * a.ph + a.tw); // twinkle
      var n = 0, o = now - a.flashAt;
      if (Math.abs(o) < a.flashDur) {
        n = Math.abs(o) <= a.flashDur / 2
          ? Math.pow(2 * Math.abs(o) / a.flashDur, 2)
          : Math.pow(2 - 2 * Math.abs(o) / a.flashDur, 2);
      } else if (o > a.flashDur) {
        a.flashAt = now + 2000 + 9000 * Math.random();
        a.flashDur = 220 + 280 * Math.random();
      }
      var s = Math.min(1, 0.3 + 0.6 * t + 0.7 * n);
      var c = a.r * (1 + 0.6 * n);

      ctx.beginPath();
      ctx.arc(a.x, a.y, c, 0, 2 * Math.PI);
      ctx.fillStyle = "rgba(255,255,255," + s + ")";
      ctx.fill();

      // diffraction spikes on bright stars
      if (a.r > 1.2 || n > 0.2) {
        var e = 2.4 * c;
        ctx.beginPath();
        ctx.moveTo(a.x - e, a.y); ctx.lineTo(a.x + e, a.y);
        ctx.moveTo(a.x, a.y - e); ctx.lineTo(a.x, a.y + e);
        ctx.strokeStyle = "rgba(255,255,255," + Math.min(0.8, s * 0.8) + ")";
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    // meteors
    if (!REDUCED) {
      var want = 1 + Math.floor(3 * Math.random());
      if (meteors.length < want && now - lastSpawn > 0) spawnMeteor(now);
      // spawn gate 350-2150ms
      if (lastSpawn === 0 || now - lastSpawn > 350 + 1800 * Math.random()) lastSpawn = now;
    }
    for (var j = meteors.length - 1; j >= 0; j--) {
      var m = meteors[j];
      var age = now - m.born;
      if (age > m.maxLife) { meteors.splice(j, 1); continue; }
      m.x += m.vx; m.y += m.vy;
      var prog = age / m.maxLife;          // 0→1
      var fade = (1 - prog);               // fade out
      var trail = 28 * fade + 6;
      var color = m.hue === "warm"
        ? { r: 249, g: 115, b: 22 }        // orange #f97316
        : { r: 255, g: 255, b: 255 };
      var lg = ctx.createLinearGradient(m.x, m.y, m.x - m.vx * 8, m.y - m.vy * 8);
      lg.addColorStop(0, "rgba(" + color.r + "," + color.g + "," + color.b + "," + 0.9 * fade + ")");
      lg.addColorStop(1, "rgba(" + color.r + "," + color.g + "," + color.b + ",0)");
      ctx.strokeStyle = lg;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(m.x, m.y);
      ctx.lineTo(m.x - m.vx * 8, m.y - m.vy * 8);
      ctx.stroke();
      // head
      ctx.beginPath();
      ctx.arc(m.x, m.y, 1.7, 0, 2 * Math.PI);
      ctx.fillStyle = "rgba(255,255,255," + 0.95 * fade + ")";
      ctx.fill();
    }

    if (!REDUCED) raf = requestAnimationFrame(frame);
  }

  resize();
  makeStars();
  if (REDUCED) {
    frame(performance.now() * 4); // single static frame (pet the twinkle phase)
  } else {
    raf = requestAnimationFrame(frame);
  }
  window.addEventListener("resize", resize);
})();