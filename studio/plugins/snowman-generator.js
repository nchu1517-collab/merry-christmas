/**
 * 插件 · 生成器：雪人
 * 与圣诞树共用粒子契约：x/y/z、size、layer、tone、phase。
 * 图层：ground 雪地 / body 雪身 / dark 深色（帽、眼、扣、围巾、树枝）/ light 灯串 / ornament 装饰物
 * 开场序列依赖 light 图层，因此雪人身上也绕了一条小灯串。
 */
(function () {
  'use strict';

  const LAYERS = [
    { id: 'ground', label: '雪地' },
    { id: 'body', label: '雪身' },
    { id: 'dark', label: '深色' },
    { id: 'light', label: '灯串' },
    { id: 'ornament', label: '装饰物' }
  ];

  function sphere(out, cx, cy, cz, r, count, rng) {
    for (let i = 0; i < count; i++) {
      const u = rng() * 2 - 1;
      const phi = rng() * Math.PI * 2;
      const ring = Math.sqrt(1 - u * u);
      const surf = rng() < 0.82;
      const rr = surf ? r * (0.985 + (rng() - 0.5) * 0.03) : r * Math.cbrt(rng());
      out.push({
        x: cx + Math.cos(phi) * ring * rr,
        y: cy + u * rr,
        z: cz + Math.sin(phi) * ring * rr,
        size: 3.2 + rng() * 1.6,
        layer: 'body',
        tone: rng() < 0.72 ? 'soft' : 'body',
        phase: rng() * Math.PI * 2
      });
    }
  }

  function cylinder(out, cx, cy, cz, r, h, count, rng) {
    for (let i = 0; i < count; i++) {
      const phi = rng() * Math.PI * 2;
      const rad = r * (0.7 + 0.3 * rng());
      out.push({
        x: cx + Math.cos(phi) * rad,
        y: cy + (rng() - 0.5) * h,
        z: cz + Math.sin(phi) * rad,
        size: 3.2 + rng() * 1.4,
        layer: 'dark',
        tone: 'dark',
        phase: rng() * Math.PI * 2
      });
    }
  }

  function dotCluster(out, cx, cy, cz, r, count, rng, scale) {
    const k = scale || 1;
    for (let i = 0; i < count; i++) {
      out.push({
        x: cx + (rng() - 0.5) * r * 2,
        y: cy + (rng() - 0.5) * r * 2,
        z: cz + (rng() - 0.5) * r * 0.6,
        size: (3.4 + rng() * 1.2) * k,
        layer: 'dark',
        tone: 'dark',
        phase: rng() * Math.PI * 2
      });
    }
  }

  const SPHERES = [
    { cy: 236, r: 148 },
    { cy: 452, r: 112 },
    { cy: 612, r: 82 }
  ];

  function bodyRadius(y) {
    let best = 0;
    for (let i = 0; i < SPHERES.length; i++) {
      const s = SPHERES[i];
      const dy = y - s.cy;
      if (Math.abs(dy) < s.r) {
        best = Math.max(best, Math.sqrt(s.r * s.r - dy * dy));
      }
    }
    return best;
  }

  // 给定 x/y，返回雪身最靠前的 z，用来把五官贴在表面
  function surfaceZ(x, y) {
    let best = -Infinity;
    for (let i = 0; i < SPHERES.length; i++) {
      const s = SPHERES[i];
      const rest = s.r * s.r - (y - s.cy) * (y - s.cy) - x * x;
      if (rest > 0) best = Math.max(best, Math.sqrt(rest));
    }
    return best === -Infinity ? 0 : best;
  }

  window.ArtStudio.register('generator', {
    id: 'snowman',
    name: '雪人',
    description: '三球雪身 + 礼帽围巾 + 环绕灯串，与开场序列通用',
    layers: LAYERS,

    defaults: {
      snow: { particles: 11000 }
    },

    controls: [
      { label: '雪量', min: 6000, max: 18000, step: 1000, path: ['snow', 'particles'], format: 'int' }
    ],

    build: function (input) {
      const params = input.params;
      const rng = input.rng;
      const particles = [];
      const total = Math.max(2000, Math.round(params.snow.particles));

      // 雪地：压扁的椭圆丘
      const groundCount = Math.round(total * 0.05);
      for (let i = 0; i < groundCount; i++) {
        const a = rng() * Math.PI * 2;
        const rad = Math.sqrt(rng()) * 350;
        particles.push({
          x: Math.cos(a) * rad,
          y: 84 + Math.sin(rng() * Math.PI) * 16,
          z: Math.sin(a) * rad * 0.92,
          size: 2.6 + rng() * 1.6,
          layer: 'ground',
          tone: 'soft',
          phase: rng() * Math.PI * 2
        });
      }

      // 雪身：按表面积分配
      const bodyTotal = Math.round(total * 0.8);
      const shares = [0.55, 0.3, 0.15];
      SPHERES.forEach(function (s, i) {
        sphere(particles, 0, s.cy, 0, s.r, Math.round(bodyTotal * shares[i]), rng);
      });

      // 礼帽：帽檐 + 帽筒
      cylinder(particles, 0, 690, 0, 96, 10, Math.round(total * 0.03), rng);
      cylinder(particles, 0, 738, 0, 60, 84, Math.round(total * 0.042), rng);

      // 围巾：脖子处一圈
      const scarfCount = Math.round(total * 0.015);
      for (let i = 0; i < scarfCount; i++) {
        const a = rng() * Math.PI * 2;
        const rr = 84 + (rng() - 0.5) * 8;
        particles.push({
          x: Math.cos(a) * rr,
          y: 552 + (rng() - 0.5) * 26,
          z: Math.sin(a) * rr,
          size: 3 + rng() * 1.2,
          layer: 'dark',
          tone: 'dark',
          phase: rng() * Math.PI * 2
        });
      }

      // 眼睛、嘴、纽扣：贴着雪面外侧，放大一档保证可辨
      dotCluster(particles, -27, 636, surfaceZ(27, 636) + 4, 8, 26, rng, 1.5);
      dotCluster(particles, 27, 636, surfaceZ(27, 636) + 4, 8, 26, rng, 1.5);
      for (let i = 0; i < 7; i++) {
        const a = (i / 6 - 0.5) * Math.PI * 0.62;
        const mx = Math.sin(a) * 38;
        const my = 594 - Math.cos(a) * 12;
        dotCluster(particles, mx, my, surfaceZ(mx, my) + 4, 4.5, 8, rng, 1.3);
      }
      [386, 456, 524].forEach(function (y) {
        dotCluster(particles, 0, y, surfaceZ(0, y) + 4, 9, 20, rng, 1.35);
      });

      // 胡萝卜鼻：从面部表面向前伸出
      const noseBase = surfaceZ(0, 616) + 2;
      for (let i = 0; i < 80; i++) {
        const t = rng();
        const rad = 14 * (1 - t * 0.85) * Math.sqrt(rng());
        const a = rng() * Math.PI * 2;
        particles.push({
          x: Math.cos(a) * rad,
          y: 616 + Math.sin(a) * rad,
          z: noseBase + t * 52,
          size: 3 + rng() * 1.1,
          layer: 'dark',
          tone: 'dark',
          phase: rng() * Math.PI * 2
        });
      }

      // 树枝手臂
      for (let side = -1; side <= 1; side += 2) {
        for (let i = 0; i < 90; i++) {
          const t = rng();
          particles.push({
            x: side * (138 + t * 130),
            y: 468 + t * 92 + (rng() - 0.5) * 5,
            z: (rng() - 0.5) * 12,
            size: 2.4 + rng() * 0.9,
            layer: 'dark',
            tone: 'dark',
            phase: rng() * Math.PI * 2
          });
        }
        for (let i = 0; i < 26; i++) {
          const t = rng();
          particles.push({
            x: side * (206 + t * 34),
            y: 516 + t * 34,
            z: (rng() - 0.5) * 10,
            size: 2.2 + rng() * 0.8,
            layer: 'dark',
            tone: 'dark',
            phase: rng() * Math.PI * 2
          });
        }
      }

      // 灯串：沿雪身轮廓盘旋
      const lightCount = Math.round(total * 0.012) + 60;
      for (let i = 0; i < lightCount; i++) {
        const t = i / (lightCount - 1);
        const y = 148 + t * 512;
        let rr = bodyRadius(y) + 8;
        if (y > 528 && y < 580) rr = Math.max(rr, 92);
        const theta = t * Math.PI * 2 * 9 + 0.6;
        particles.push({
          x: Math.cos(theta) * rr,
          y: y,
          z: Math.sin(theta) * rr,
          size: 3 + rng() * 1.2,
          layer: 'light',
          tone: 'light',
          phase: rng() * Math.PI * 2
        });
      }

      return {
        particles: particles,
        summary: '雪人 · 雪 ' + bodyTotal + ' · 灯 ' + lightCount
      };
    }
  });
})();
