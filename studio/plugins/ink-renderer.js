/**
 * 插件 · 渲染器：墨点（无色泥稿）
 * 契约：background / init(env) / draw(ctx, particle, q, env)
 * q = { x, y, scale, size, t }，t = 1 最近，0 最远
 * 按粒子的 tone 决定笔触，不依赖具体生成器。
 */
(function () {
  'use strict';

  let bodyStyles = [];
  let stars = [];

  function hash(i) {
    const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  function buildStars(w, h) {
    stars = [];
    for (let i = 0; i < 170; i++) {
      stars.push({
        x: hash(i + 1) * w,
        y: hash(i + 41) * h * 0.72,
        r: 0.4 + hash(i + 91) * 1.5,
        a: 0.25 + hash(i + 131) * 0.65
      });
    }
  }

  function rgba(hex, alpha) {
    const h = hex.replace('#', '');
    const r = parseInt(h.substr(0, 2), 16);
    const g = parseInt(h.substr(2, 2), 16);
    const b = parseInt(h.substr(4, 2), 16);
    return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
  }

  function nightBackground(ctx, env) {
    const grad = ctx.createLinearGradient(0, 0, 0, env.height);
    grad.addColorStop(0, '#070b1a');
    grad.addColorStop(0.52, '#101a38');
    grad.addColorStop(1, '#1c2c4f');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, env.width, env.height);

    const moon = ctx.createRadialGradient(
      env.width * 0.79, env.height * 0.15, 2,
      env.width * 0.79, env.height * 0.15, 150
    );
    moon.addColorStop(0, 'rgba(255,246,214,0.35)');
    moon.addColorStop(0.25, 'rgba(255,240,200,0.12)');
    moon.addColorStop(1, 'rgba(255,240,200,0)');
    ctx.fillStyle = moon;
    ctx.fillRect(0, 0, env.width, env.height);
    ctx.fillStyle = 'rgba(255,247,220,0.92)';
    ctx.beginPath();
    ctx.arc(env.width * 0.79, env.height * 0.15, 34, 0, Math.PI * 2);
    ctx.fill();

    stars.forEach(function (s) {
      ctx.globalAlpha = s.a;
      ctx.fillStyle = '#e8f1ff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
  }

  function drawColor(ctx, p, q, env, size) {
    const col = q.color;
    const t = q.t;
    const alpha = 0.35 + 0.65 * t;

    if (p.tone === 'light' || p.tone === 'glow') {
      const isStar = p.layer === 'star';
      if (!isStar) {
        ctx.globalAlpha = 0.14 + 0.18 * t;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(q.x, q.y, Math.max(1.6, size * 2.1), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = isStar ? 0.95 : 0.9;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(q.x, q.y, Math.max(0.7, size * (isStar ? 1.15 : 0.95)), 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      return;
    }

    if (p.tone === 'ornament') {
      const r = Math.max(2, size * 1.1);
      ctx.strokeStyle = rgba(col, 0.55 + 0.4 * t);
      ctx.lineWidth = Math.max(1, r * 0.22);
      if (p.shape === 'star') {
        starPath(ctx, q.x, q.y, r);
        ctx.stroke();
      } else if (p.shape === 'bell') {
        ctx.fillStyle = rgba(col, 0.75);
        bellPath(ctx, q.x, q.y, r);
      } else {
        ctx.beginPath();
        ctx.arc(q.x, q.y, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = rgba('#ffffff', 0.55);
        ctx.beginPath();
        ctx.arc(q.x - r * 0.3, q.y - r * 0.3, Math.max(0.6, r * 0.16), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      return;
    }

    if (p.tone === 'line') {
      const ang = p.dir || 0;
      const len = Math.max(2, size * 2.6);
      const dx = Math.cos(ang) * len;
      const dy = Math.sin(ang) * len;
      ctx.strokeStyle = rgba(col, 0.25 + 0.6 * t);
      ctx.lineWidth = Math.max(0.7, size * 0.32);
      ctx.beginPath();
      ctx.moveTo(q.x - dx * 0.5, q.y - dy * 0.5);
      ctx.lineTo(q.x + dx * 0.5, q.y + dy * 0.5);
      ctx.stroke();
      ctx.fillStyle = rgba(col, 0.55 + 0.35 * t);
      ctx.beginPath();
      ctx.arc(q.x + dx * 0.5, q.y + dy * 0.5, Math.max(0.5, size * 0.5), 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    if (p.tone === 'ring') {
      ctx.strokeStyle = rgba(col, 0.5 + 0.4 * t);
      ctx.lineWidth = Math.max(1, size * 0.2);
      ctx.beginPath();
      ctx.arc(q.x, q.y, Math.max(1, size * 0.5), 0, Math.PI * 2);
      ctx.stroke();
      return;
    }

    ctx.fillStyle = rgba(col, p.tone === 'soft' ? alpha * 0.55 : alpha);
    const radius = p.tone === 'dark' ? size * 1.2 : size * 1.45;
    ctx.beginPath();
    ctx.arc(q.x, q.y, Math.max(0.4, radius), 0, Math.PI * 2);
    ctx.fill();
  }

  function buildStyles() {
    bodyStyles = [];
    for (let i = 0; i < 40; i++) {
      const t = i / 39;
      const g = Math.round(212 - 188 * Math.pow(t, 1.05));
      const a = (0.5 + 0.5 * t).toFixed(2);
      bodyStyles.push('rgba(' + g + ',' + g + ',' + Math.max(0, g - 2) + ',' + a + ')');
    }
  }

  function starPath(ctx, x, y, r) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI / 2 + i * Math.PI / 5;
      const rad = i % 2 === 0 ? r : r * 0.44;
      const px = x + Math.cos(ang) * rad;
      const py = y + Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function bellPath(ctx, x, y, r) {
    ctx.beginPath();
    ctx.moveTo(x - r, y + r * 0.78);
    ctx.lineTo(x - r * 0.52, y + r * 0.18);
    ctx.quadraticCurveTo(x - r * 0.52, y - r * 0.92, x, y - r);
    ctx.quadraticCurveTo(x + r * 0.52, y - r * 0.92, x + r * 0.52, y + r * 0.18);
    ctx.lineTo(x + r, y + r * 0.78);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y + r * 0.96, Math.max(0.8, r * 0.16), 0, Math.PI * 2);
    ctx.fill();
  }

  window.ArtStudio.register('renderer', {
    id: 'ink',
    name: '墨点 · 星雪',
    background: function (ctx, env) {
      const pal = env.palette || {};
      if (pal.enabled && pal.background === 'klein') {
        const rad = ctx.createRadialGradient(
          env.width * 0.5, env.height * 0.42, 40,
          env.width * 0.5, env.height * 0.52, Math.max(env.width, env.height) * 0.78
        );
        rad.addColorStop(0, '#00268f');
        rad.addColorStop(0.5, '#001d70');
        rad.addColorStop(1, '#000d38');
        ctx.fillStyle = rad;
        ctx.fillRect(0, 0, env.width, env.height);
        return;
      }
      if (pal.enabled && pal.background === 'night') {
        nightBackground(ctx, env);
        return;
      }
      ctx.fillStyle = '#faf9f5';
      ctx.fillRect(0, 0, env.width, env.height);
    },
    defaults: { weight: 1, ink: 0.85 },
    controls: [
      { label: '笔触重量', min: 0.6, max: 1.6, step: 0.05, path: ['weight'] },
      { label: '墨色浓度', min: 0.5, max: 1.2, step: 0.05, path: ['ink'] }
    ],

    init: function (env) {
      buildStyles();
      buildStars(env ? env.width : 1200, env ? env.height : 1200);
    },

    draw: function (ctx, p, q, env) {
      if (q.size <= 0.05) return; // 尺寸为 0 表示该粒子当前不可见
      const t = q.t;
      const pr = q.params || {};
      const weight = pr.weight || 1;
      const ink = pr.ink === undefined ? 0.85 : pr.ink;
      const size = q.size * weight;
      if (q.color && env.palette && env.palette.enabled) {
        drawColor(ctx, p, q, env, size);
        return;
      }
      ctx.globalAlpha = ink;

      if (p.tone === 'body') {
        const idx = Math.min(bodyStyles.length - 1, Math.max(0, Math.floor(t * bodyStyles.length)));
        ctx.fillStyle = bodyStyles[idx];
        ctx.beginPath();
        ctx.arc(q.x, q.y, Math.max(0.45, size * 1.5), 0, Math.PI * 2);
        ctx.fill();

      } else if (p.tone === 'soft') {
        const g = Math.round(232 - 34 * t);
        ctx.fillStyle = 'rgba(' + g + ',' + g + ',' + (g + 3) + ',0.85)';
        ctx.beginPath();
        ctx.arc(q.x, q.y, Math.max(0.4, size), 0, Math.PI * 2);
        ctx.fill();

      } else if (p.tone === 'dark') {
        const g = Math.round(122 - 88 * t);
        ctx.fillStyle = 'rgb(' + g + ',' + Math.max(0, g - 2) + ',' + Math.max(0, g - 5) + ')';
        ctx.beginPath();
        ctx.arc(q.x, q.y, Math.max(0.45, size * 1.2), 0, Math.PI * 2);
        ctx.fill();

      } else if (p.tone === 'line') {
        const ang = p.dir || 0;
        const len = Math.max(2, size * 2.6);
        const dx = Math.cos(ang) * len;
        const dy = Math.sin(ang) * len;
        const g = Math.round(150 - 100 * t);
        ctx.strokeStyle = 'rgba(' + g + ',' + g + ',' + g + ',0.85)';
        ctx.lineWidth = Math.max(0.6, size * 0.3);
        ctx.beginPath();
        ctx.moveTo(q.x - dx * 0.5, q.y - dy * 0.5);
        ctx.lineTo(q.x + dx * 0.5, q.y + dy * 0.5);
        ctx.stroke();
        ctx.fillStyle = 'rgba(' + g + ',' + g + ',' + g + ',0.8)';
        ctx.beginPath();
        ctx.arc(q.x + dx * 0.5, q.y + dy * 0.5, Math.max(0.5, size * 0.45), 0, Math.PI * 2);
        ctx.fill();

      } else if (p.tone === 'ring') {
        ctx.strokeStyle = 'rgba(68,66,62,0.9)';
        ctx.lineWidth = Math.max(1, size * 0.18);
        ctx.beginPath();
        ctx.arc(q.x, q.y, Math.max(1, size * 0.45), 0, Math.PI * 2);
        ctx.stroke();

      } else if (p.tone === 'glow') {
        ctx.fillStyle = 'rgba(253,252,246,0.95)';
        ctx.beginPath();
        ctx.arc(q.x, q.y, Math.max(0.8, size), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(150,147,140,0.35)';
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.arc(q.x, q.y, Math.max(1.2, size * 1.9), 0, Math.PI * 2);
        ctx.stroke();

      } else if (p.tone === 'ornament') {
        const r = Math.max(2, size * 0.95);
        ctx.strokeStyle = 'rgba(74,70,62,0.92)';
        ctx.lineWidth = Math.max(1, r * 0.2);
        if (p.shape === 'star') {
          starPath(ctx, q.x, q.y, r);
          ctx.stroke();
        } else if (p.shape === 'bell') {
          ctx.fillStyle = 'rgba(74,70,62,0.92)';
          bellPath(ctx, q.x, q.y, r);
        } else {
          ctx.beginPath();
          ctx.arc(q.x, q.y, r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,253,246,0.9)';
          ctx.beginPath();
          ctx.arc(q.x - r * 0.28, q.y - r * 0.28, Math.max(0.6, r * 0.18), 0, Math.PI * 2);
          ctx.fill();
        }

      } else {
        ctx.fillStyle = 'rgba(255,254,248,0.95)';
        ctx.beginPath();
        ctx.arc(q.x, q.y, Math.max(0.7, size * 1.15), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  });
})();
