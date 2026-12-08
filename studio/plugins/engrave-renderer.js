/**
 * 插件 · 渲染器：刻线（无色铜版风格）
 * 同样只依赖 tone，用于验证渲染器可替换。
 */
(function () {
  'use strict';

  let bodyStyles = [];

  function buildStyles() {
    bodyStyles = [];
    for (let i = 0; i < 32; i++) {
      const t = i / 31;
      const g = Math.round(200 - 178 * Math.pow(t, 1.1));
      bodyStyles.push('rgba(' + g + ',' + g + ',' + Math.max(0, g - 2) + ',0.9)');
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
  }

  window.ArtStudio.register('renderer', {
    id: 'engrave',
    name: '刻线（无色）',
    background: '#f6f4ee',
    defaults: { weight: 1, ink: 0.85 },
    controls: [
      { label: '刻线重量', min: 0.6, max: 1.6, step: 0.05, path: ['weight'] },
      { label: '线条浓度', min: 0.5, max: 1.2, step: 0.05, path: ['ink'] }
    ],

    init: function () {
      buildStyles();
    },

    draw: function (ctx, p, q) {
      if (q.size <= 0.05) return; // 尺寸为 0 表示该粒子当前不可见
      const t = q.t;
      const pr = q.params || {};
      const weight = pr.weight || 1;
      const ink = pr.ink === undefined ? 0.85 : pr.ink;
      const size = q.size * weight;
      const len = Math.max(1, size * 2.2);
      const style = bodyStyles[Math.min(bodyStyles.length - 1, Math.max(0, Math.floor(t * bodyStyles.length)))];
      ctx.globalAlpha = ink;

      if (p.tone === 'body' || p.tone === 'soft' || p.tone === 'dark') {
        ctx.strokeStyle = style;
        ctx.lineWidth = Math.max(0.6, size * 0.5);
        ctx.beginPath();
        ctx.moveTo(q.x, q.y - len * 0.5);
        ctx.lineTo(q.x, q.y + len * 0.5);
        ctx.stroke();

      } else if (p.tone === 'ring') {
        ctx.strokeStyle = 'rgba(70,68,64,0.85)';
        ctx.lineWidth = Math.max(1, size * 0.16);
        ctx.beginPath();
        ctx.arc(q.x, q.y, Math.max(1.4, size * 0.5), 0, Math.PI * 2);
        ctx.stroke();

      } else if (p.tone === 'glow') {
        ctx.strokeStyle = 'rgba(120,117,110,0.55)';
        ctx.lineWidth = 1;
        const r = Math.max(1.4, size * 1.1);
        ctx.beginPath();
        ctx.moveTo(q.x - r, q.y);
        ctx.lineTo(q.x + r, q.y);
        ctx.moveTo(q.x, q.y - r);
        ctx.lineTo(q.x, q.y + r);
        ctx.stroke();

      } else if (p.tone === 'ornament') {
        const r = Math.max(2, size * 0.95);
        ctx.strokeStyle = 'rgba(70,67,60,0.9)';
        ctx.lineWidth = Math.max(1, r * 0.16);
        if (p.shape === 'star') {
          starPath(ctx, q.x, q.y, r);
          ctx.stroke();
        } else if (p.shape === 'bell') {
          bellPath(ctx, q.x, q.y, r);
        } else {
          ctx.beginPath();
          ctx.arc(q.x, q.y, r, 0, Math.PI * 2);
          ctx.stroke();
        }

      } else {
        ctx.fillStyle = 'rgba(90,88,84,0.85)';
        ctx.beginPath();
        ctx.arc(q.x, q.y, Math.max(0.8, size * 0.8), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  });
})();
