/**
 * 插件 · 特效：飘雪
 * 契约：init(env) / update(dt, env) / draw(ctx, env)，画在场景之后。
 */
(function () {
  'use strict';

  let flakes = [];

  function spawn(env, anywhere) {
    return {
      x: Math.random() * env.width,
      y: anywhere ? Math.random() * env.height : -12,
      r: 0.8 + Math.random() * 1.9,
      vy: 14 + Math.random() * 34,
      drift: 6 + Math.random() * 18,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.18 + Math.random() * 0.3
    };
  }

  window.ArtStudio.register('effect', {
    id: 'snow',
    name: '飘雪',
    enabledByDefault: false,

    init: function (env) {
      flakes = [];
      for (let i = 0; i < 220; i++) flakes.push(spawn(env, true));
    },

    update: function (dt, env) {
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.y += f.vy * dt;
        f.phase += dt * 0.8;
        f.x += Math.sin(f.phase) * f.drift * dt;
        if (f.y > env.height + 12) {
          flakes[i] = spawn(env, false);
        }
      }
    },

    draw: function (ctx, env) {
      ctx.fillStyle = 'rgba(118,116,110,0.2)';
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        ctx.globalAlpha = f.alpha;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  });
})();
