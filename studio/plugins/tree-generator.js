/**
 * 插件 · 生成器：针雪螺旋（3D 粒子冷杉）
 * 契约：defaults / controls / layers / build({ seed, params, rng })
 * 输出粒子：{ x, y, z, size, layer, tone, phase }
 *   tone 是渲染器的唯一着色依据：body / soft / dark / ring / glow / light
 */
(function () {
  'use strict';

  const TAU = Math.PI * 2;
  const GOLDEN_ANGLE = 2.399963229728653;

  const DEFAULTS = {
    world: {
      baseY: 78,
      height: 820,
      baseRadius: 332,
      tiers: 22,
      tierSpread: 0.66,
      radiusPower: 1.15
    },
    foliage: {
      particles: 13000,
      spiralTurns: 9,
      jitter: 0.04,
      tipChance: 0.05,
      shellRatio: 0.62
    },
    ornaments: { count: 120, minSize: 7, maxSize: 14, minGap: 30 },
    lights: { count: 220, size: 3.4, turns: 11 },
    star: { points: 5, radius: 82, particles: 760, thickness: 10, gap: 56 },
    trunk: { radius: 34, particles: 320, height: 96 },
    ground: { particles: 1200, radius: 305, height: 14 }
  };

  const LAYERS = [
    { id: 'ground', label: '雪堆' },
    { id: 'trunk', label: '树干' },
    { id: 'foliage', label: '针叶' },
    { id: 'light', label: '灯串' },
    { id: 'ornament', label: '装饰球' },
    { id: 'star', label: '顶星' }
  ];

  const CONTROLS = [
    { label: '针叶密度', type: 'range', min: 6000, max: 24000, step: 1000, path: ['foliage', 'particles'], format: 'int' },
    { label: '装饰球数量', type: 'range', min: 0, max: 200, step: 4, path: ['ornaments', 'count'], format: 'int' },
    { label: '灯串圈数', type: 'range', min: 2, max: 24, step: 1, path: ['lights', 'turns'], format: 'int' }
  ];

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function buildTiers(world) {
    const tiers = [];
    for (let k = 0; k < world.tiers; k++) {
      tiers.push({
        index: k,
        uTop: k / world.tiers,
        uBottom: (k + 1) / world.tiers,
        rBottom: world.baseRadius * Math.pow((k + 1) / world.tiers, world.radiusPower)
      });
    }
    return tiers;
  }

  function surfaceRadius(tiers, u, world) {
    const k = clamp(Math.floor(u * tiers.length), 0, tiers.length - 1);
    const tier = tiers[k];
    const v = clamp((u - tier.uTop) / (tier.uBottom - tier.uTop), 0, 1);
    return tier.rBottom * (world.tierSpread + (1 - world.tierSpread) * Math.pow(v, 0.85));
  }

  function heightAt(world, u) {
    return world.baseY + (1 - u) * world.height;
  }

  function pointInPolygon(px, py, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i].x;
      const yi = poly[i].y;
      const xj = poly[j].x;
      const yj = poly[j].y;
      if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) {
        inside = !inside;
      }
    }
    return inside;
  }

  function build(context) {
    const params = context.params;
    const rnd = context.rng;
    const world = params.world;
    const tiers = buildTiers(world);
    const particles = [];

    // 雪堆
    const ground = params.ground;
    for (let i = 0; i < ground.particles; i++) {
      const ang = rnd() * TAU;
      const rad = Math.sqrt(rnd()) * ground.radius;
      const dome = Math.pow(1 - rad / ground.radius, 1.5);
      particles.push({
        x: Math.cos(ang) * rad,
        y: dome * ground.height * (0.35 + 0.65 * rnd()) - 2,
        z: Math.sin(ang) * rad,
        size: 1.6 + rnd() * 2,
        layer: 'ground',
        tone: 'soft',
        phase: 0
      });
    }

    // 树干
    const trunk = params.trunk;
    for (let i = 0; i < trunk.particles; i++) {
      const ang = rnd() * TAU;
      const r = trunk.radius * Math.sqrt(rnd());
      particles.push({
        x: Math.cos(ang) * r,
        y: rnd() * trunk.height,
        z: Math.sin(ang) * r,
        size: 2 + rnd() * 1.6,
        layer: 'trunk',
        tone: 'dark',
        phase: 0
      });
    }

    // 针叶：表面螺旋 + 体内填充
    const foliage = params.foliage;
    const totalWeight = tiers.reduce(function (s, t) { return s + t.rBottom; }, 0);
    tiers.forEach(function (tier) {
      const share = Math.max(1, Math.round(foliage.particles * (tier.rBottom / totalWeight)));
      for (let i = 0; i < share; i++) {
        const v = Math.pow(rnd(), 0.62);
        const u = tier.uTop + v * (tier.uBottom - tier.uTop);
        const rMax = tier.rBottom * (world.tierSpread + (1 - world.tierSpread) * Math.pow(v, 0.85));
        const baseTheta = i * GOLDEN_ANGLE + tier.index * 1.7 + u * foliage.spiralTurns * TAU;

        let r;
        let theta;
        if (rnd() < foliage.shellRatio) {
          theta = baseTheta + (rnd() - 0.5) * foliage.jitter * TAU;
          r = rMax * (0.86 + rnd() * 0.14);
        } else {
          theta = rnd() * TAU;
          r = rMax * Math.sqrt(rnd());
        }

        let size = (1.8 + rnd() * 2.2) * (0.7 + 0.3 * rnd());
        const tone = (v > 0.8 && rnd() < foliage.tipChance) ? 'light' : 'body';
        if (tone === 'light') size += 0.8;

        particles.push({
          x: Math.cos(theta) * r,
          y: heightAt(world, u) - Math.pow(v, 6) * 14 + (rnd() - 0.5) * 3,
          z: Math.sin(theta) * r,
          size: size,
          layer: 'foliage',
          tone: tone,
          phase: 0
        });
      }
    });

    // 灯串
    const lights = params.lights;
    const phase0 = rnd() * TAU;
    for (let i = 0; i < lights.count; i++) {
      const t = (i + 0.5) / lights.count;
      const u = 0.035 + 0.915 * t;
      const theta = phase0 + t * lights.turns * TAU + (rnd() - 0.5) * 0.25;
      const r = surfaceRadius(tiers, u, world) * 1.03;
      particles.push({
        x: Math.cos(theta) * r,
        y: heightAt(world, u) - 2,
        z: Math.sin(theta) * r,
        size: lights.size * (0.8 + 0.4 * rnd()),
        layer: 'light',
        tone: 'glow',
        phase: rnd() * TAU
      });
    }

    // 装饰球：三维最小间距
    const orn = params.ornaments;
    const placed = [];
    let attempts = 0;
    const maxAttempts = Math.max(1, orn.count) * 60;
    while (placed.length < orn.count && attempts < maxAttempts) {
      attempts++;
      let acc = rnd() * totalWeight;
      let tier = tiers[tiers.length - 1];
      for (let k = 0; k < tiers.length; k++) {
        acc -= tiers[k].rBottom;
        if (acc <= 0) {
          tier = tiers[k];
          break;
        }
      }
      const v = 0.35 + rnd() * 0.6;
      const u = tier.uTop + v * (tier.uBottom - tier.uTop);
      const theta = rnd() * TAU;
      const r = surfaceRadius(tiers, u, world) + 2;
      const x = Math.cos(theta) * r;
      const y = heightAt(world, u);
      const z = Math.sin(theta) * r;

      let tooClose = false;
      for (let j = 0; j < placed.length; j++) {
        const dx = placed[j].x - x;
        const dy = placed[j].y - y;
        const dz = placed[j].z - z;
        if (dx * dx + dy * dy + dz * dz < orn.minGap * orn.minGap) {
          tooClose = true;
          break;
        }
      }
      if (tooClose) continue;

      placed.push({ x: x, y: y, z: z });
      particles.push({
        x: x,
        y: y,
        z: z,
        size: lerp(orn.minSize, orn.maxSize, rnd()),
        layer: 'ornament',
        tone: 'ring',
        phase: rnd() * TAU
      });
    }

    // 顶星：实心五角星棱柱
    const star = params.star;
    const cy = world.baseY + world.height + star.gap;
    const poly = [];
    for (let i = 0; i < star.points * 2; i++) {
      const ang = Math.PI / 2 + i * (Math.PI / star.points);
      const rad = i % 2 === 0 ? star.radius : star.radius * 0.4;
      poly.push({ x: Math.cos(ang) * rad, y: Math.sin(ang) * rad });
    }

    const outlineCount = Math.round(star.particles * 0.55);
    const perEdge = Math.max(1, Math.floor(outlineCount / poly.length));
    for (let e = 0; e < poly.length; e++) {
      const a = poly[e];
      const b = poly[(e + 1) % poly.length];
      for (let i = 0; i < perEdge; i++) {
        const t = rnd();
        particles.push({
          x: lerp(a.x, b.x, t) + (rnd() - 0.5) * 1.8,
          y: cy + lerp(a.y, b.y, t) + (rnd() - 0.5) * 1.8,
          z: (rnd() - 0.5) * star.thickness,
          size: 1.8 + rnd() * 1.8,
          layer: 'star',
          tone: 'light',
          phase: rnd() * TAU
        });
      }
    }

    const fillCount = Math.max(0, star.particles - perEdge * poly.length);
    let filled = 0;
    let tries = 0;
    while (filled < fillCount && tries < fillCount * 40) {
      tries++;
      const lx = (rnd() * 2 - 1) * star.radius;
      const ly = (rnd() * 2 - 1) * star.radius;
      if (!pointInPolygon(lx, ly, poly)) continue;
      particles.push({
        x: lx,
        y: cy + ly,
        z: (rnd() - 0.5) * star.thickness,
        size: 1.6 + rnd() * 2,
        layer: 'star',
        tone: 'light',
        phase: rnd() * TAU
      });
      filled++;
    }

    const counts = {};
    LAYERS.forEach(function (layer) { counts[layer.id] = 0; });
    particles.forEach(function (p) { counts[p.layer] += 1; });

    return {
      particles: particles,
      counts: counts,
      summary: '22 层 · 叶 ' + counts.foliage + ' · 灯 ' + counts.light +
      ' · 球 ' + counts.ornament + ' · 星 ' + counts.star
    };
  }

  window.ArtStudio.register('generator', {
    id: 'tree',
    name: '针雪螺旋',
    description: '固定 22 层锥面 + 黄金角螺旋的粒子冷杉',
    defaults: DEFAULTS,
    controls: CONTROLS,
    layers: LAYERS,
    build: build
  });
})();
