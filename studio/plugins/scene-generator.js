/**
 * 插件 · 生成器：3D 场景
 * 一片有边界的雪地，按 items 摆放多个模型（松树 / 雪人 / 礼物盒）。
 * 固定第三人称视角，布置由「布置」面板点击画布完成。
 */
(function () {
  'use strict';

  const BASE = 78;
  const LIMIT_X = 560;
  const LIMIT_Z = 460;

  function subParams(type) {
    if (type === 'tree') return { foliage: { particles: 4800 }, lights: { turns: 8 } };
    if (type === 'snowman') return { snow: { particles: 5000 } };
    return {};
  }

  const LAYERS = [
    { id: 'ground', label: '雪地' },
    { id: 'body', label: '雪身 / 盒身' },
    { id: 'foliage', label: '针叶' },
    { id: 'trunk', label: '树干' },
    { id: 'dark', label: '深色' },
    { id: 'light', label: '灯串 / 缎带' },
    { id: 'ornament', label: '装饰物' },
    { id: 'star', label: '顶星' }
  ];

  window.ArtStudio.register('generator', {
    id: 'scene',
    name: '3D 场景',
    description: '固定视角的雪地布景，右侧「布置」点击画面摆放模型',
    camera: { yaw: 0.5, pitch: 0.38, dist: 2600 },
    lockCamera: true,
    layers: LAYERS,

    defaults: {
      items: [
        { type: 'tree', x: -20, z: -40, scale: 0.62, rot: 0 },
        { type: 'snowman', x: -360, z: 130, scale: 0.38, rot: 0.25 },
        { type: 'gift', x: 230, z: 180, scale: 0.5, rot: -0.3 },
        { type: 'gift', x: 430, z: 40, scale: 0.36, rot: 0.5 },
        { type: 'tree', x: 390, z: -240, scale: 0.32, rot: 0.5 }
      ]
    },

    controls: [],

    build: function (input) {
      const params = input.params;
      const rng = input.rng;
      const particles = [];

      // 场地：方形雪地，带边界点阵
      for (let z = -LIMIT_Z; z <= LIMIT_Z; z += 36) {
        for (let x = -LIMIT_X; x <= LIMIT_X; x += 36) {
          const edge = Math.abs(x) > LIMIT_X - 60 || Math.abs(z) > LIMIT_Z - 60;
          particles.push({
            x: x + (rng() - 0.5) * 20,
            y: BASE + (rng() - 0.5) * 4,
            z: z + (rng() - 0.5) * 20,
            size: edge ? 4 + rng() * 1.4 : 2.2 + rng() * 1.2,
            layer: 'ground',
            tone: edge ? 'light' : 'soft',
            phase: rng() * Math.PI * 2
          });
        }
      }

      const items = Array.isArray(params.items) ? params.items : [];
      let placed = 0;
      items.forEach(function (item, index) {
        if (!item || item.type === 'scene') return;
        const model = window.ArtStudio.buildModel(item.type, (input.seed || 1) + index * 97, subParams(item.type));
        if (!model || !Array.isArray(model.particles)) return;
        placed++;
        const s = item.scale || 1;
        const rot = item.rot || 0;
        const cosR = Math.cos(rot);
        const sinR = Math.sin(rot);
        const ox = item.x || 0;
        const oz = item.z || 0;
        model.particles.forEach(function (p) {
          const x = p.x * s;
          const z = p.z * s;
          particles.push({
            x: ox + x * cosR - z * sinR,
            y: BASE + (p.y - BASE) * s + (item.y || 0),
            z: oz + x * sinR + z * cosR,
            size: p.size * s,
            layer: p.layer,
            tone: p.tone,
            shape: p.shape,
            phase: p.phase
          });
        });
      });

      return {
        particles: particles,
        summary: '场景 · 模型 ' + placed + ' · 粒子 ' + particles.length
      };
    }
  });
})();
