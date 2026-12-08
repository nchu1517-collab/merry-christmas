/**
 * 针雪螺旋 3D · Needle-Snow Helix (3D)
 * 阶段一：仅建模。输出带体积坐标的粒子数据，不做任何绘制。
 * 世界坐标：y 轴向上，地面 y = 0，树干中轴为 x = z = 0。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ChristmasTree3D = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const TAU = Math.PI * 2;
  const GOLDEN_ANGLE = 2.399963229728653; // 黄金角
  const MODEL_VERSION = 'needle-snow-helix-3d/1.0';

  const LAYERS = ['ground', 'trunk', 'foliage', 'light', 'ornament', 'star'];

  // 调色板保留给上色阶段；无色泥稿不读取
  const PALETTES = {
    foliage: ['#0c2618', '#11341f', '#174527', '#1f552f', '#296439', '#357443'],
    tips: ['#8fae6a', '#c9b46b'],
    ornaments: ['#c4472f', '#e2a63f', '#f0e2c6', '#7d9fc0', '#a8452f', '#d8d2bd'],
    lights: ['#ffe3a3', '#ffcf72'],
    star: ['#f7d06a', '#ffe9a8'],
    trunk: ['#3b2a1c', '#4a3524', '#5a4330'],
    ground: ['#dbe4ec', '#e6ecf1', '#eef3f7']
  };

  const DEFAULT_PARAMS = {
    seed: 20251225,
    world: {
      baseY: 78,          // 树冠底部高度，下方露出树干
      height: 820,        // 树冠高度
      baseRadius: 332,
      tiers: 6,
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
    ornaments: {
      count: 120,
      minSize: 7,
      maxSize: 14,
      minGap: 30
    },
    lights: {
      count: 220,
      size: 3.4,
      turns: 11
    },
    star: {
      points: 5,
      radius: 82,
      particles: 760,
      thickness: 10,
      gap: 56
    },
    trunk: {
      radius: 34,
      particles: 320,
      height: 96
    },
    ground: {
      particles: 1200,
      radius: 305,
      height: 14
    },
    palette: PALETTES
  };

  // ───────────────────────────── 基础工具 ─────────────────────────────

  function createRandom(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function pick(rnd, arr) {
    return arr[Math.floor(rnd() * arr.length) % arr.length];
  }

  function isPlainObject(v) {
    return v && typeof v === 'object' && !Array.isArray(v);
  }

  function mergeParams(base, override) {
    const out = {};
    Object.keys(base).forEach(function (key) {
      const b = base[key];
      out[key] = isPlainObject(b) ? mergeParams(b, {}) : b;
    });
    if (isPlainObject(override)) {
      Object.keys(override).forEach(function (key) {
        if (isPlainObject(out[key]) && isPlainObject(override[key])) {
          out[key] = mergeParams(out[key], override[key]);
        } else {
          out[key] = override[key];
        }
      });
    }
    return out;
  }

  // ───────────────────────────── 几何骨架 ─────────────────────────────

  // 分段锥面：u = 0 树尖，u = 1 树底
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

  // u → 世界高度
  function heightAt(world, u) {
    return world.baseY + (1 - u) * world.height;
  }

  // ───────────────────────────── 各图层 ─────────────────────────────

  // 雪堆：地面上的扁圆丘
  function addGround(out, params, rnd) {
    const ground = params.ground;
    for (let i = 0; i < ground.particles; i++) {
      const ang = rnd() * TAU;
      const rad = Math.sqrt(rnd()) * ground.radius;
      const dome = Math.pow(1 - rad / ground.radius, 1.5);
      out.push({
        x: Math.cos(ang) * rad,
        y: dome * ground.height * (0.35 + 0.65 * rnd()) - 2,
        z: Math.sin(ang) * rad,
        size: 1.6 + rnd() * 2,
        color: pick(rnd, PALETTES.ground),
        layer: 'ground',
        phase: 0
      });
    }
  }

  // 树干：实心圆柱
  function addTrunk(out, params, rnd) {
    const trunk = params.trunk;
    for (let i = 0; i < trunk.particles; i++) {
      const ang = rnd() * TAU;
      const r = trunk.radius * Math.sqrt(rnd());
      out.push({
        x: Math.cos(ang) * r,
        y: rnd() * trunk.height,
        z: Math.sin(ang) * r,
        size: 2 + rnd() * 1.6,
        color: pick(rnd, PALETTES.trunk),
        layer: 'trunk',
        phase: 0
      });
    }
  }

  // 针叶：锥体体积采样，表面与体内混合
  function addFoliage(out, params, rnd, tiers) {
    const world = params.world;
    const foliage = params.foliage;
    const totalWeight = tiers.reduce(function (s, t) {
      return s + t.rBottom;
    }, 0);

    tiers.forEach(function (tier) {
      const share = Math.max(1, Math.round(foliage.particles * (tier.rBottom / totalWeight)));
      for (let i = 0; i < share; i++) {
        const v = Math.pow(rnd(), 0.62); // 偏向裙摆
        const u = tier.uTop + v * (tier.uBottom - tier.uTop);
        const rMax = tier.rBottom * (world.tierSpread + (1 - world.tierSpread) * Math.pow(v, 0.85));
        const baseTheta = i * GOLDEN_ANGLE + tier.index * 1.7 + u * foliage.spiralTurns * TAU;

        let r;
        let theta;
        if (rnd() < foliage.shellRatio) {
          // 表面针叶：贴附锥面，形成螺旋纹理
          theta = baseTheta + (rnd() - 0.5) * foliage.jitter * TAU;
          r = rMax * (0.86 + rnd() * 0.14);
        } else {
          // 体内针叶：撑起体积
          theta = rnd() * TAU;
          r = rMax * Math.sqrt(rnd());
        }

        let size = (1.8 + rnd() * 2.2) * (0.7 + 0.3 * rnd());
        let color = pick(rnd, PALETTES.foliage);
        if (v > 0.8 && rnd() < foliage.tipChance) {
          color = pick(rnd, PALETTES.tips);
          size += 0.8;
        }

        out.push({
          x: Math.cos(theta) * r,
          y: heightAt(world, u) - Math.pow(v, 6) * 14 + (rnd() - 0.5) * 3,
          z: Math.sin(theta) * r,
          size: size,
          color: color,
          layer: 'foliage',
          phase: 0
        });
      }
    });
  }

  // 灯串：绕锥面螺旋上升
  function addLights(out, params, rnd, tiers) {
    const world = params.world;
    const lights = params.lights;
    const phase0 = rnd() * TAU;
    for (let i = 0; i < lights.count; i++) {
      const t = (i + 0.5) / lights.count;
      const u = 0.035 + 0.915 * t;
      const theta = phase0 + t * lights.turns * TAU + (rnd() - 0.5) * 0.25;
      const r = surfaceRadius(tiers, u, world) * 1.03;
      out.push({
        x: Math.cos(theta) * r,
        y: heightAt(world, u) - 2,
        z: Math.sin(theta) * r,
        size: lights.size * (0.8 + 0.4 * rnd()),
        color: pick(rnd, PALETTES.lights),
        layer: 'light',
        phase: rnd() * TAU
      });
    }
  }

  // 装饰球：锥面表面，三维最小间距
  function addOrnaments(out, params, rnd, tiers) {
    const world = params.world;
    const orn = params.ornaments;
    const placed = [];
    const totalWeight = tiers.reduce(function (s, t) {
      return s + t.rBottom;
    }, 0);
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
      out.push({
        x: x,
        y: y,
        z: z,
        size: lerp(orn.minSize, orn.maxSize, rnd()),
        color: pick(rnd, PALETTES.ornaments),
        layer: 'ornament',
        phase: rnd() * TAU
      });
    }
  }

  // 顶星：实心五角星棱柱，任意角度都可读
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

  function addStar(out, params, rnd) {
    const world = params.world;
    const star = params.star;
    const cy = world.baseY + world.height + star.gap;

    const poly = [];
    for (let i = 0; i < star.points * 2; i++) {
      const ang = Math.PI / 2 + i * (Math.PI / star.points);
      const rad = i % 2 === 0 ? star.radius : star.radius * 0.4;
      poly.push({ x: Math.cos(ang) * rad, y: Math.sin(ang) * rad });
    }

    // 轮廓粒子
    const outlineCount = Math.round(star.particles * 0.55);
    const perEdge = Math.max(1, Math.floor(outlineCount / poly.length));
    for (let e = 0; e < poly.length; e++) {
      const a = poly[e];
      const b = poly[(e + 1) % poly.length];
      for (let i = 0; i < perEdge; i++) {
        const t = rnd();
        out.push({
          x: lerp(a.x, b.x, t) + (rnd() - 0.5) * 1.8,
          y: cy + lerp(a.y, b.y, t) + (rnd() - 0.5) * 1.8,
          z: (rnd() - 0.5) * star.thickness,
          size: 1.8 + rnd() * 1.8,
          color: pick(rnd, PALETTES.star),
          layer: 'star',
          phase: rnd() * TAU
        });
      }
    }

    // 体内粒子（拒绝采样填满星形）
    const fillCount = Math.max(0, star.particles - perEdge * poly.length);
    let filled = 0;
    let tries = 0;
    while (filled < fillCount && tries < fillCount * 40) {
      tries++;
      const lx = (rnd() * 2 - 1) * star.radius;
      const ly = (rnd() * 2 - 1) * star.radius;
      if (!pointInPolygon(lx, ly, poly)) continue;
      out.push({
        x: lx,
        y: cy + ly,
        z: (rnd() - 0.5) * star.thickness,
        size: 1.6 + rnd() * 2,
        color: pick(rnd, PALETTES.star),
        layer: 'star',
        phase: rnd() * TAU
      });
      filled++;
    }
  }

  // ───────────────────────────── 建模入口 ─────────────────────────────

  function buildModel(userParams) {
    const params = mergeParams(DEFAULT_PARAMS, userParams || {});
    const rnd = createRandom(params.seed);
    const tiers = buildTiers(params.world);
    const particles = [];

    addGround(particles, params, rnd);
    addTrunk(particles, params, rnd);
    addFoliage(particles, params, rnd, tiers);
    addLights(particles, params, rnd, tiers);
    addOrnaments(particles, params, rnd, tiers);
    addStar(particles, params, rnd);

    const counts = {};
    LAYERS.forEach(function (layer) {
      counts[layer] = 0;
    });
    const bounds = { minX: Infinity, minY: Infinity, minZ: Infinity, maxX: -Infinity, maxY: -Infinity, maxZ: -Infinity };
    particles.forEach(function (p) {
      counts[p.layer] += 1;
      bounds.minX = Math.min(bounds.minX, p.x);
      bounds.maxX = Math.max(bounds.maxX, p.x);
      bounds.minY = Math.min(bounds.minY, p.y);
      bounds.maxY = Math.max(bounds.maxY, p.y);
      bounds.minZ = Math.min(bounds.minZ, p.z);
      bounds.maxZ = Math.max(bounds.maxZ, p.z);
    });
    Object.keys(bounds).forEach(function (k) {
      bounds[k] = Math.round(bounds[k] * 100) / 100;
    });

    return {
      version: MODEL_VERSION,
      seed: params.seed,
      params: params,
      geometry: { tiers: tiers, height: params.world.height, baseY: params.world.baseY },
      particles: particles,
      counts: counts,
      bounds: bounds,
      palette: params.palette
    };
  }

  function validateModel(model) {
    const errors = [];
    if (!model || !Array.isArray(model.particles) || model.particles.length === 0) {
      return { ok: false, errors: ['模型为空或没有粒子'] };
    }
    const b = model.bounds;

    for (let i = 0; i < model.particles.length; i++) {
      const p = model.particles[i];
      if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.z)) {
        errors.push('第 ' + i + ' 个粒子坐标非有限值');
        break;
      }
      if (!(p.size > 0)) {
        errors.push('第 ' + i + ' 个粒子尺寸无效');
        break;
      }
      if (!/^#[0-9a-f]{6}$/i.test(p.color)) {
        errors.push('第 ' + i + ' 个粒子颜色格式错误：' + p.color);
        break;
      }
    }

    const counted = LAYERS.reduce(function (sum, layer) {
      return sum + (model.counts[layer] || 0);
    }, 0);
    if (counted !== model.particles.length) {
      errors.push('图层计数与粒子总数不一致');
    }
    if (Math.abs(b.minX) > 420 || Math.abs(b.maxX) > 420 || Math.abs(b.minZ) > 420 || Math.abs(b.maxZ) > 420) {
      errors.push('水平范围超出预期');
    }
    if (b.minY < -30 || b.maxY > 1120) {
      errors.push('高度范围超出预期');
    }

    return { ok: errors.length === 0, errors: errors };
  }

  function describeModel(model) {
    const lines = [];
    lines.push('3D 模型 ' + model.version + ' · seed ' + model.seed);
    lines.push('粒子总数 ' + model.particles.length);
    LAYERS.forEach(function (layer) {
      lines.push('  ' + layer.padEnd(9, ' ') + model.counts[layer]);
    });
    lines.push(
      '包围盒 x[' + model.bounds.minX + ', ' + model.bounds.maxX + '] ' +
      'y[' + model.bounds.minY + ', ' + model.bounds.maxY + '] ' +
      'z[' + model.bounds.minZ + ', ' + model.bounds.maxZ + ']'
    );
    return lines.join('\n');
  }

  return {
    MODEL_VERSION: MODEL_VERSION,
    LAYERS: LAYERS,
    PALETTES: PALETTES,
    DEFAULT_PARAMS: DEFAULT_PARAMS,
    GOLDEN_ANGLE: GOLDEN_ANGLE,
    createRandom: createRandom,
    buildModel: buildModel,
    validateModel: validateModel,
    describeModel: describeModel
  };
});
