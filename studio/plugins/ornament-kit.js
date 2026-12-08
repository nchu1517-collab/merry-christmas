/**
 * 插件 · 装饰器：彩球装饰
 * 契约：decorate({ model, params, rng, seed }) → 追加粒子数组
 * 从生成器的实体图层（ foliage / body ）中挑表面粒子，挂上圆球 / 星形 / 铃铛。
 * 装饰器不认识具体生成器，只依赖粒子坐标与图层。
 */
(function () {
  'use strict';

  const SURFACE_LAYERS = ['foliage', 'body'];

  window.ArtStudio.register('decorator', {
    id: 'ornament-kit',
    name: '彩球装饰',
    enabledByDefault: true,

    defaults: {
      shape: 'ball',
      count: 96,
      size: 1
    },

    controls: [
      {
        label: '造型',
        type: 'select',
        path: ['shape'],
        options: [
          { value: 'ball', label: '圆球' },
          { value: 'star', label: '星形' },
          { value: 'bell', label: '铃铛' }
        ]
      },
      { label: '数量', min: 0, max: 160, step: 4, path: ['count'], format: 'int' },
      { label: '大小', min: 0.6, max: 1.8, step: 0.1, path: ['size'] }
    ],

    decorate: function (input) {
      const model = input.model;
      const params = input.params;
      const rng = input.rng;
      const count = Math.round(params.count || 0);
      if (count <= 0) return [];

      const solid = model.particles.filter(function (p) {
        return SURFACE_LAYERS.indexOf(p.layer) >= 0;
      });
      if (!solid.length) return [];

      // 按高度分桶，只保留靠近外轮廓的粒子，避免装饰物埋进体内
      const bins = {};
      solid.forEach(function (p) {
        const key = Math.floor(p.y / 40);
        const r = Math.sqrt(p.x * p.x + p.z * p.z);
        if (!(key in bins) || r > bins[key]) bins[key] = r;
      });
      const surface = solid.filter(function (p) {
        const r = Math.sqrt(p.x * p.x + p.z * p.z);
        return r >= bins[Math.floor(p.y / 40)] * 0.8;
      });
      if (!surface.length) return [];

      const picked = [];
      const minD2 = 44 * 44;
      let guard = 0;
      while (picked.length < count && guard < count * 60) {
        guard++;
        const p = surface[Math.floor(rng() * surface.length)];
        let ok = true;
        for (let i = 0; i < picked.length; i++) {
          const dx = picked[i].x - p.x;
          const dy = picked[i].y - p.y;
          const dz = picked[i].z - p.z;
          if (dx * dx + dy * dy + dz * dz < minD2) {
            ok = false;
            break;
          }
        }
        if (ok) picked.push(p);
      }

      const size = 7 * (params.size || 1);
      return picked.map(function (p) {
        const rad = Math.sqrt(p.x * p.x + p.z * p.z) || 1;
        const k = (rad + 2.5) / rad;
        return {
          x: p.x * k,
          y: p.y,
          z: p.z * k,
          size: size,
          layer: 'ornament',
          tone: 'ornament',
          shape: params.shape || 'ball',
          phase: rng() * Math.PI * 2
        };
      });
    }
  });
})();
