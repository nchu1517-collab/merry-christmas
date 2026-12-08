/**
 * 针雪螺旋 · Needle-Snow Helix
 * 阶段一：仅建模。只生成粒子数据，不做任何绘制 / 渲染。
 * 数据可被 p5.js、Canvas 2D 或 WebGL 渲染器直接消费。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ChristmasTreeModel = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const TAU = Math.PI * 2;
  const GOLDEN_ANGLE = 2.399963229728653; // 黄金角 ≈ 137.5°，保证粒子不结团
  const MODEL_VERSION = 'needle-snow-helix/1.0';

  const LAYERS = ['ground', 'trunk', 'foliage', 'light', 'ornament', 'star'];

  // 调色板：由暗到亮，深度决定索引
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
    canvas: { width: 1200, height: 1200 },
    tree: {
      cx: 600,
      apexY: 170,
      baseY: 990,
      baseRadius: 332,
      tiers: 6,
      tierSpread: 0.66,
      radiusPower: 1.15
    },
    foliage: {
      particles: 14000,
      spiralTurns: 9,
      jitter: 0.04,
      tipChance: 0.05
    },
    ornaments: {
      count: 96,
      minSize: 7,
      maxSize: 15,
      minGap: 26
    },
    lights: {
      count: 180,
      size: 3.2,
      turns: 11
    },
    star: {
      points: 5,
      radius: 78,
      particles: 420
    },
    trunk: {
      radius: 34,
      particles: 180,
      height: 92
    },
    ground: {
      particles: 720,
      width: 480,
      thickness: 44
    },
    palette: PALETTES
  };

  // ───────────────────────────── 基础工具 ─────────────────────────────

  // mulberry32：可复现的种子随机源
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

  // 分段锥面：每层底半径按幂律增长，层与层之间形成裙摆断裂
  function buildTiers(tree) {
    const tiers = [];
    for (let k = 0; k < tree.tiers; k++) {
      tiers.push({
        index: k,
        uTop: k / tree.tiers,
        uBottom: (k + 1) / tree.tiers,
        rBottom: tree.baseRadius * Math.pow((k + 1) / tree.tiers, tree.radiusPower)
      });
    }
    return tiers;
  }

  // 归一化高度 u（0 = 树尖，1 = 树底）处的锥面半径
  function surfaceRadius(tiers, u, tree) {
    const k = clamp(Math.floor(u * tiers.length), 0, tiers.length - 1);
    const tier = tiers[k];
    const v = clamp((u - tier.uTop) / (tier.uBottom - tier.uTop), 0, 1);
    return tier.rBottom * (tree.tierSpread + (1 - tree.tierSpread) * Math.pow(v, 0.85));
  }

  function foliageColor(rnd, near) {
    const pal = PALETTES.foliage;
    const idx = clamp(Math.floor(near * pal.length + (rnd() - 0.5) * 1.4), 0, pal.length - 1);
    return pal[idx];
  }

  // ───────────────────────────── 各图层 ─────────────────────────────

  // 雪堆：扁椭圆，后缘粒子更暗
  function addGround(out, params, rnd) {
    const tree = params.tree;
    const ground = params.ground;
    for (let i = 0; i < ground.particles; i++) {
      const ang = rnd() * TAU;
      const rad = Math.sqrt(rnd());
      const near = (Math.sin(ang) + 1) / 2;
      out.push({
        x: tree.cx + Math.cos(ang) * rad * ground.width * 0.5,
        y: tree.baseY + 24 + Math.sin(ang) * rad * ground.thickness,
        size: (1.6 + rnd() * 2) * (0.65 + 0.35 * near),
        color: pick(rnd, PALETTES.ground),
        depth: Math.sin(ang) * rad,
        layer: 'ground',
        phase: 0
      });
    }
  }

  // 树干：圆柱面粒子，只露在树底与雪堆之间
  function addTrunk(out, params, rnd) {
    const tree = params.tree;
    const trunk = params.trunk;
    for (let i = 0; i < trunk.particles; i++) {
      const theta = rnd() * TAU;
      const near = (Math.sin(theta) + 1) / 2;
      out.push({
        x: tree.cx + Math.cos(theta) * trunk.radius * (0.9 + rnd() * 0.2),
        y: tree.baseY - 8 + rnd() * trunk.height,
        size: 2 + 1.6 * near,
        color: pick(rnd, PALETTES.trunk),
        depth: Math.sin(theta) * 0.8,
        layer: 'trunk',
        phase: 0
      });
    }
  }

  // 针叶：按层分配粒子，黄金角 + 螺旋决定方位，深度决定明暗与大小
  function addFoliage(out, params, rnd, tiers, treeHeight) {
    const tree = params.tree;
    const foliage = params.foliage;
    const totalWeight = tiers.reduce(function (s, t) {
      return s + t.rBottom;
    }, 0);

    tiers.forEach(function (tier) {
      const share = Math.max(1, Math.round(foliage.particles * (tier.rBottom / totalWeight)));
      for (let i = 0; i < share; i++) {
        const v = Math.pow(rnd(), 0.62); // 偏向裙摆，让层底更密
        const u = tier.uTop + v * (tier.uBottom - tier.uTop);
        const rMax = tier.rBottom * (tree.tierSpread + (1 - tree.tierSpread) * Math.pow(v, 0.85));
        const baseTheta = i * GOLDEN_ANGLE + tier.index * 1.7 + u * foliage.spiralTurns * TAU;

        let dx;
        let dz;
        if (rnd() < 0.65) {
          // 表面针叶：沿螺旋贴附锥面
          const theta = baseTheta + (rnd() - 0.5) * foliage.jitter * TAU;
          const rr = rMax * (0.86 + rnd() * 0.14);
          dx = Math.cos(theta) * rr;
          dz = Math.sin(theta);
        } else {
          // 体内针叶：填满投影面，撑起体量
          const theta = rnd() * TAU;
          const p = Math.sqrt(rnd());
          dx = Math.cos(theta) * p * rMax;
          dz = Math.sin(theta) * Math.sqrt(1 - p * p) * (rnd() < 0.5 ? 1 : -1);
        }

        const near = (dz + 1) / 2;
        const wobble = 1 + (rnd() - 0.5) * 2 * foliage.jitter;
        let size = (1.6 + rnd() * 2.0) * (0.62 + 0.38 * near);
        let color = foliageColor(rnd, near);

        // 少量枝梢镀金，作为视觉锚点
        if (v > 0.8 && rnd() < foliage.tipChance) {
          color = pick(rnd, PALETTES.tips);
          size += 0.9;
        }

        out.push({
          x: tree.cx + dx * wobble,
          y: tree.apexY + u * treeHeight + Math.pow(v, 6) * 14 + (rnd() - 0.5) * 3,
          size: size,
          color: color,
          depth: dz,
          layer: 'foliage',
          phase: 0
        });
      }
    });
  }

  // 灯串：沿锥面螺旋上升，每颗灯带随机相位等待渲染阶段点亮
  function addLights(out, params, rnd, tiers, treeHeight) {
    const tree = params.tree;
    const lights = params.lights;
    const phase0 = rnd() * TAU;
    for (let i = 0; i < lights.count; i++) {
      const t = (i + 0.5) / lights.count;
      const u = 0.035 + 0.915 * t;
      const theta = phase0 + t * lights.turns * TAU + (rnd() - 0.5) * 0.25;
      const r = surfaceRadius(tiers, u, tree) * 1.03;
      const depth = Math.sin(theta);
      const near = (depth + 1) / 2;
      out.push({
        x: tree.cx + Math.cos(theta) * r,
        y: tree.apexY + u * treeHeight - 2,
        size: lights.size * (0.55 + 0.45 * near),
        color: pick(rnd, PALETTES.lights),
        depth: depth,
        layer: 'light',
        phase: rnd() * TAU
      });
    }
  }

  // 装饰球：锥面上做拒绝采样，保证最小间距
  function addOrnaments(out, params, rnd, tiers, treeHeight) {
    const tree = params.tree;
    const orn = params.ornaments;
    const placed = [];
    const totalWeight = tiers.reduce(function (s, t) {
      return s + t.rBottom;
    }, 0);
    let attempts = 0;
    const maxAttempts = orn.count * 60;

    while (placed.length < orn.count && attempts < maxAttempts) {
      attempts++;
      // 按层面积加权挑选
      let acc = rnd() * totalWeight;
      let tier = tiers[tiers.length - 1];
      for (let k = 0; k < tiers.length; k++) {
        acc -= tiers[k].rBottom;
        if (acc <= 0) {
          tier = tiers[k];
          break;
        }
      }
      const v = 0.4 + rnd() * 0.55;
      const u = tier.uTop + v * (tier.uBottom - tier.uTop);
      const theta = rnd() * TAU;
      const r = surfaceRadius(tiers, u, tree) + 2;
      const x = tree.cx + Math.cos(theta) * r;
      const y = tree.apexY + u * treeHeight;
      const depth = Math.sin(theta);

      // 正面的球画大一些，避免与已有球挤在一起
      let tooClose = false;
      const gap = orn.minGap * (0.75 + 0.25 * depth);
      for (let j = 0; j < placed.length; j++) {
        const dx = placed[j].x - x;
        const dy = placed[j].y - y;
        if (dx * dx + dy * dy < gap * gap) {
          tooClose = true;
          break;
        }
      }
      if (tooClose) continue;

      placed.push({ x: x, y: y });
      const near = (depth + 1) / 2;
      out.push({
        x: x,
        y: y,
        size: lerp(orn.minSize, orn.maxSize, rnd()) * (0.6 + 0.4 * near),
        color: pick(rnd, PALETTES.ornaments),
        depth: depth,
        layer: 'ornament',
        phase: rnd() * TAU
      });
    }
  }

  // 顶星：五角星轮廓 + 中心辉光，永远朝向正面
  function addStar(out, params, rnd) {
    const star = params.star;
    const cx = params.tree.cx;
    const cy = params.tree.apexY - star.radius * 0.52;

    const verts = [];
    for (let i = 0; i < star.points * 2; i++) {
      const ang = -Math.PI / 2 + i * (Math.PI / star.points);
      const rad = i % 2 === 0 ? star.radius : star.radius * 0.42;
      verts.push({ x: Math.cos(ang) * rad, y: Math.sin(ang) * rad });
    }

    const outlineCount = Math.round(star.particles * 0.72);
    const perEdge = Math.max(1, Math.floor(outlineCount / verts.length));
    for (let e = 0; e < verts.length; e++) {
      const a = verts[e];
      const b = verts[(e + 1) % verts.length];
      for (let i = 0; i < perEdge; i++) {
        const t = rnd();
        out.push({
          x: cx + lerp(a.x, b.x, t) + (rnd() - 0.5) * 2.4,
          y: cy + lerp(a.y, b.y, t) + (rnd() - 0.5) * 2.4,
          size: 1.6 + rnd() * 2.2,
          color: pick(rnd, PALETTES.star),
          depth: 0.6,
          layer: 'star',
          phase: rnd() * TAU
        });
      }
    }

    const glowCount = Math.max(0, star.particles - perEdge * verts.length);
    for (let i = 0; i < glowCount; i++) {
      const ang = rnd() * TAU;
      const rad = star.radius * 0.34 * Math.sqrt(rnd());
      out.push({
        x: cx + Math.cos(ang) * rad,
        y: cy + Math.sin(ang) * rad,
        size: 1.4 + rnd() * 2,
        color: pick(rnd, PALETTES.star),
        depth: 0.6,
        layer: 'star',
        phase: rnd() * TAU
      });
    }
  }

  // ───────────────────────────── 建模入口 ─────────────────────────────

  function buildModel(userParams) {
    const params = mergeParams(DEFAULT_PARAMS, userParams || {});
    const rnd = createRandom(params.seed);
    const tiers = buildTiers(params.tree);
    const treeHeight = params.tree.baseY - params.tree.apexY;
    const particles = [];

    addGround(particles, params, rnd);
    addTrunk(particles, params, rnd);
    addFoliage(particles, params, rnd, tiers, treeHeight);
    addLights(particles, params, rnd, tiers, treeHeight);
    addOrnaments(particles, params, rnd, tiers, treeHeight);
    addStar(particles, params, rnd);

    // 画家算法：远 → 近，渲染阶段按数组顺序绘制即可
    particles.sort(function (a, b) {
      return a.depth - b.depth;
    });

    const counts = {};
    LAYERS.forEach(function (layer) {
      counts[layer] = 0;
    });
    const bounds = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
    particles.forEach(function (p) {
      counts[p.layer] += 1;
      bounds.minX = Math.min(bounds.minX, p.x);
      bounds.minY = Math.min(bounds.minY, p.y);
      bounds.maxX = Math.max(bounds.maxX, p.x);
      bounds.maxY = Math.max(bounds.maxY, p.y);
    });
    bounds.minX = Math.round(bounds.minX * 100) / 100;
    bounds.minY = Math.round(bounds.minY * 100) / 100;
    bounds.maxX = Math.round(bounds.maxX * 100) / 100;
    bounds.maxY = Math.round(bounds.maxY * 100) / 100;

    return {
      version: MODEL_VERSION,
      seed: params.seed,
      params: params,
      geometry: { treeHeight: treeHeight, tiers: tiers },
      particles: particles,
      counts: counts,
      bounds: bounds,
      palette: params.palette
    };
  }

  // ───────────────────────────── 自检 ─────────────────────────────

  function validateModel(model) {
    const errors = [];
    if (!model || !Array.isArray(model.particles) || model.particles.length === 0) {
      return { ok: false, errors: ['模型为空或没有粒子'] };
    }
    const W = model.params.canvas.width;
    const H = model.params.canvas.height;

    for (let i = 0; i < model.particles.length; i++) {
      const p = model.particles[i];
      if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) {
        errors.push('第 ' + i + ' 个粒子坐标非有限值');
        break;
      }
      if (p.x < 0 || p.x > W || p.y < 0 || p.y > H) {
        errors.push('第 ' + i + ' 个粒子越界：' + p.layer + ' (' + p.x.toFixed(1) + ', ' + p.y.toFixed(1) + ')');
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
      if (p.depth < -1.001 || p.depth > 1.001) {
        errors.push('第 ' + i + ' 个粒子深度越界：' + p.depth);
        break;
      }
    }

    const counted = LAYERS.reduce(function (sum, layer) {
      return sum + (model.counts[layer] || 0);
    }, 0);
    if (counted !== model.particles.length) {
      errors.push('图层计数与粒子总数不一致');
    }

    // 按深度排序验证（允许相等）
    for (let i = 1; i < model.particles.length; i++) {
      if (model.particles[i].depth < model.particles[i - 1].depth - 1e-9) {
        errors.push('粒子未按深度排序，位置 ' + i);
        break;
      }
    }

    return { ok: errors.length === 0, errors: errors };
  }

  function describeModel(model) {
    const lines = [];
    lines.push('模型 ' + model.version + ' · seed ' + model.seed);
    lines.push('粒子总数 ' + model.particles.length);
    LAYERS.forEach(function (layer) {
      lines.push('  ' + layer.padEnd(9, ' ') + model.counts[layer]);
    });
    lines.push(
      '包围盒 x[' + model.bounds.minX + ', ' + model.bounds.maxX + '] ' +
      'y[' + model.bounds.minY + ', ' + model.bounds.maxY + ']'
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
