/**
 * 插件 · 渲染器：墨点（无色泥稿）
 * 契约：background / init(env) / draw(ctx, particle, q, env)
 * q = { x, y, scale, size, t }，t = 1 最近，0 最远
 * 按粒子的 tone 决定笔触，不依赖具体生成器。
 */
(function () {
  'use strict';

  let bodyStyles = [];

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
    name: '墨点（无色）',
    background: '#faf9f5',
    defaults: { weight: 1, ink: 0.85 },
    controls: [
      { label: '笔触重量', min: 0.6, max: 1.6, step: 0.05, path: ['weight'] },
      { label: '墨色浓度', min: 0.5, max: 1.2, step: 0.05, path: ['ink'] }
    ],

    init: function () {
      buildStyles();
    },

    draw: function (ctx, p, q, env) {
      if (q.size <= 0.05) return; // 尺寸为 0 表示该粒子当前不可见
      const t = q.t;
      const pr = q.params || {};
      const weight = pr.weight || 1;
      const ink = pr.ink === undefined ? 0.85 : pr.ink;
      const size = q.size * weight;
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
