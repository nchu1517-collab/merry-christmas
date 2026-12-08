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

  window.ArtStudio.register('renderer', {
    id: 'engrave',
    name: '刻线（无色）',
    background: '#f6f4ee',

    init: function () {
      buildStyles();
    },

    draw: function (ctx, p, q) {
      if (q.size <= 0.05) return; // 尺寸为 0 表示该粒子当前不可见
      const t = q.t;
      const size = q.size;
      const len = Math.max(1, size * 2.2);
      const style = bodyStyles[Math.min(bodyStyles.length - 1, Math.max(0, Math.floor(t * bodyStyles.length)))];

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

      } else {
        ctx.fillStyle = 'rgba(90,88,84,0.85)';
        ctx.beginPath();
        ctx.arc(q.x, q.y, Math.max(0.8, size * 0.8), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  });
})();
