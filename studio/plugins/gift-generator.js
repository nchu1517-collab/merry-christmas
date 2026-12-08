/**
 * 插件 · 生成器：礼物盒
 * 方盒 + 十字缎带 + 顶部蝴蝶结，可作为主模型或场景摆件。
 * 图层：body 盒身 / light 缎带 / ornament 装饰物
 */
(function () {
  'use strict';

  const BASE = 78;
  const HALF = 110;
  const HEIGHT = 220;
  const TOP = BASE + HEIGHT;

  window.ArtStudio.register('generator', {
    id: 'gift',
    name: '礼物盒',
    description: '方盒、十字缎带与蝴蝶结，适合放进 3D 场景',
    layers: [
      { id: 'body', label: '盒身' },
      { id: 'light', label: '缎带' },
      { id: 'ornament', label: '装饰物' }
    ],

    defaults: { scale: 1 },
    controls: [
      { label: '尺寸', min: 0.6, max: 1.6, step: 0.1, path: ['scale'] }
    ],

    build: function (input) {
      const rng = input.rng;
      const k = input.params.scale || 1;
      const particles = [];

      function push(x, y, z, layer, tone, size) {
        particles.push({
          x: x,
          y: y,
          z: z,
          size: size || 3.2,
          layer: layer,
          tone: tone,
          phase: rng() * Math.PI * 2
        });
      }

      // 盒身：四个侧面 + 顶面
      const boxCount = 3200;
      for (let i = 0; i < boxCount; i++) {
        const face = Math.floor(rng() * 5);
        let x = 0, y = 0, z = 0;
        if (face === 0 || face === 1) {
          z = face === 0 ? HALF : -HALF;
          x = (rng() * 2 - 1) * HALF;
          y = BASE + rng() * HEIGHT;
        } else if (face === 2 || face === 3) {
          x = face === 2 ? HALF : -HALF;
          z = (rng() * 2 - 1) * HALF;
          y = BASE + rng() * HEIGHT;
        } else {
          y = TOP;
          x = (rng() * 2 - 1) * HALF;
          z = (rng() * 2 - 1) * HALF;
        }
        push(x, y, z, 'body', 'body', 2.8 + rng() * 1.2);
      }

      // 缎带：两条互相垂直的带子
      const ribbon = Math.round(boxCount * 0.16);
      for (let i = 0; i < ribbon; i++) {
        const band = rng() < 0.5 ? 0 : 1;
        const side = Math.floor(rng() * 4);
        const w = 13;
        let x = 0, y = 0, z = 0;
        if (band === 0) {
          if (side === 0) {
            z = (rng() * 2 - 1) * HALF;
            x = (rng() * 2 - 1) * w;
            y = TOP;
          } else if (side === 1) {
            z = HALF;
            x = (rng() * 2 - 1) * w;
            y = BASE + rng() * HEIGHT;
          } else if (side === 2) {
            z = -HALF;
            x = (rng() * 2 - 1) * w;
            y = BASE + rng() * HEIGHT;
          } else {
            x = (rng() * 2 - 1) * w;
            y = TOP;
            z = (rng() * 2 - 1) * HALF;
          }
        } else {
          if (side === 0) {
            z = (rng() * 2 - 1) * w;
            x = (rng() * 2 - 1) * HALF;
            y = TOP;
          } else if (side === 1) {
            x = HALF;
            z = (rng() * 2 - 1) * w;
            y = BASE + rng() * HEIGHT;
          } else if (side === 2) {
            x = -HALF;
            z = (rng() * 2 - 1) * w;
            y = BASE + rng() * HEIGHT;
          } else {
            x = (rng() * 2 - 1) * HALF;
            z = (rng() * 2 - 1) * w;
            y = TOP;
          }
        }
        push(x, y, z, 'light', 'light', 3 + rng() * 1.2);
      }

      // 蝴蝶结：两圈缎带 + 结心
      for (let side = -1; side <= 1; side += 2) {
        for (let i = 0; i < 110; i++) {
          const a = (i / 110) * Math.PI * 2;
          const lx = Math.cos(a) * 34;
          const ly = Math.sin(a) * 20;
          push(side * 26 + lx * 0.5, TOP + 18 + ly, lx * 0.55, 'light', 'light', 2.8 + rng() * 1.2);
        }
      }
      for (let i = 0; i < 90; i++) {
        const a = rng() * Math.PI * 2;
        const rad = 13 * Math.sqrt(rng());
        push(Math.cos(a) * rad, TOP + 16 + Math.sin(a) * rad, Math.sin(a) * rad * 0.7, 'light', 'light', 3 + rng() * 1.2);
      }

      // 统一缩放：以地面为锚点
      if (k !== 1) {
        particles.forEach(function (p) {
          p.x *= k;
          p.z *= k;
          p.y = BASE + (p.y - BASE) * k;
          p.size *= k;
        });
      }

      return {
        particles: particles,
        summary: '礼物盒 · 盒 ' + boxCount + ' · 缎带 ' + (ribbon + 310)
      };
    }
  });
})();
