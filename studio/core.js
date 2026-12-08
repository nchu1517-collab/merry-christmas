/**
 * 针雪 Studio · 插件化生成艺术核心
 * ------------------------------------------------------------
 * 四类扩展点：
 *   generator  生成器：提供参数 schema、图层、build() 输出粒子
 *   renderer   渲染器：把粒子画到画布上（决定风格与色彩）
 *   effect     特效：在渲染之后叠加，可逐帧更新
 *   panel      参数面板：往侧栏挂自定义控件
 *   io         导入导出：预设 / 图片 / 分享
 *
 * 页面只需引入本文件与插件，然后调用 ArtStudio.mount(...)。
 */
(function (global) {
  'use strict';

  const registry = { generator: [], renderer: [], effect: [], panel: [], io: [], decorator: [] };

  const state = {
    seed: 20251225,
    generatorId: null,
    rendererId: null,
    params: {},
    layers: {},
    effects: {},
    decorators: {},
    rendererParams: {},
    palette: {
      enabled: true,
      background: 'night',
      layers: {
        ground: '#3c4a72',
        trunk: '#a5825e',
        foliage: '#a9e6bd',
        body: '#e9f0ff',
        dark: '#1b2233',
        light: '#ffd48a',
        ornament: '#ff9d8a',
        star: '#ffe7ae'
      }
    },
    theme: {
      accent: '#d97757',
      page: '#f3efe6',
      card: '#ffffff'
    },
    cameraLocked: false,
    display: {
      to: '朋友',
      msg: '圣诞快乐',
      from: '',
      align: 'center',
      size: 'md',
      frame: true,
      position: 'below'
    },
    camera: { yaw: 0.6, pitch: 0.12, dist: 2500 },
    autoRotate: true,
    spin: 0.3
  };

  const view = { focal: 1850, pivotY: 470, cx: 600, cy: 600 };

  let stage = null;
  let ctx2d = null;
  let width = 1200;
  let height = 1200;
  let model = null;
  let buffers = null;
  let dirty = true;
  let lastTime = 0;
  let drag = null;
  let downPoint = null;
  let clickSubs = [];
  let rebuildTimer = null;
  let sections = {};
  let uiHooks = [];

  // ───────────────────────────── 工具 ─────────────────────────────

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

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

  function setPath(obj, path, value) {
    let cur = obj;
    for (let i = 0; i < path.length - 1; i++) {
      if (typeof cur[path[i]] !== 'object' || cur[path[i]] === null) cur[path[i]] = {};
      cur = cur[path[i]];
    }
    cur[path[path.length - 1]] = value;
  }

  function getPath(obj, path) {
    let cur = obj;
    for (let i = 0; i < path.length; i++) {
      if (cur === null || cur === undefined) return undefined;
      cur = cur[path[i]];
    }
    return cur;
  }

  function activeGenerator() {
    return registry.generator.find(function (g) {
      return g.id === state.generatorId;
    }) || registry.generator[0];
  }

  function activeRenderer() {
    return registry.renderer.find(function (r) {
      return r.id === state.rendererId;
    }) || registry.renderer[0];
  }

  function env() {
    return {
      width: width,
      height: height,
      state: state,
      model: model,
      palette: state.palette,
      camera: state.camera,
      time: performance.now() / 1000,
      project: projectPoint,
      requestRender: function () {
        dirty = true;
      }
    };
  }

  // 世界坐标 → 屏幕坐标，供插件自行绘制叠加层
  function projectPoint(p) {
    const cam = state.camera;
    const cosY = Math.cos(cam.yaw);
    const sinY = Math.sin(cam.yaw);
    const cosP = Math.cos(cam.pitch);
    const sinP = Math.sin(cam.pitch);
    const x1 = p.x * cosY + p.z * sinY;
    const z1 = -p.x * sinY + p.z * cosY;
    const y0 = p.y - view.pivotY;
    const y2 = y0 * cosP - z1 * sinP;
    const z2 = y0 * sinP + z1 * cosP;
    const d = z2 + cam.dist;
    const s = view.focal / (d > 1 ? d : 1);
    return {
      x: view.cx + x1 * s,
      y: view.cy - y2 * s,
      scale: s,
      depth: d
    };
  }

  // ───────────────────────────── 注册与生命周期 ─────────────────────────────

  function register(type, plugin) {
    if (!registry[type]) throw new Error('未知插件类型：' + type);
    if (!plugin || !plugin.id) throw new Error('插件缺少 id');
    if (registry[type].some(function (p) { return p.id === plugin.id; })) {
      console.warn('插件重复注册：' + type + '/' + plugin.id);
      return;
    }
    registry[type].push(plugin);
  }

  function mount(opts) {
    stage = opts.canvas;
    ctx2d = stage.getContext('2d');
    width = opts.width || 1200;
    height = opts.height || 1200;
    sections = opts.sections || {};

    if (!registry.generator.length) throw new Error('没有可用的生成器插件');
    if (!registry.renderer.length) throw new Error('没有可用的渲染器插件');

    try {
      const saved = JSON.parse(localStorage.getItem('needle-theme') || 'null');
      if (saved) Object.assign(state.theme, saved);
    } catch (err) {
      /* 无痕模式下忽略 */
    }

    if (!state.generatorId) state.generatorId = registry.generator[0].id;
    if (!state.rendererId) state.rendererId = registry.renderer[0].id;
    registry.renderer.forEach(function (r) {
      state.rendererParams[r.id] = Object.assign(clone(r.defaults || {}), state.rendererParams[r.id] || {});
    });
    registry.decorator.forEach(function (d) {
      const prev = state.decorators[d.id] || {};
      state.decorators[d.id] = {
        enabled: prev.enabled !== undefined ? prev.enabled : !!d.enabledByDefault,
        params: Object.assign(clone(d.defaults || {}), prev.params || {})
      };
    });
    initRenderer();

    registry.effect.forEach(function (fx) {
      state.effects[fx.id] = !!fx.enabledByDefault;
      if (fx.init) fx.init(env());
    });

    buildSeedUI();
    buildGeneratorUI();
    buildRendererUI();
    buildDecoratorUI();
    buildEffectUI();
    activateGenerator(state.generatorId);
    buildPanelUI();
    buildIOUI();
    bindCamera();
    bindSectionToggles();
    applyTheme();
    updateSummary();
    requestAnimationFrame(loop);
  }

  // 网页主题：强调色 / 页面底色 / 卡片底色，写入 CSS 变量
  function applyTheme() {
    const root = document.documentElement;
    root.style.setProperty('--accent', state.theme.accent);
    root.style.setProperty('--page-bg', state.theme.page);
    root.style.setProperty('--card-bg', state.theme.card);
    root.style.setProperty('--anthropic-orange', state.theme.accent);
  }

  function saveTheme() {
    try {
      localStorage.setItem('needle-theme', JSON.stringify(state.theme));
    } catch (err) {
      /* 忽略隐私模式下的存储失败 */
    }
  }

  function setTheme(patch) {
    Object.assign(state.theme, patch || {});
    applyTheme();
    saveTheme();
    return state.theme;
  }

  function activateGenerator(id) {
    const g = registry.generator.find(function (x) { return x.id === id; });
    if (!g) return;
    state.generatorId = id;
    state.cameraLocked = !!g.lockCamera;
    state.camera = g.camera ? clone(g.camera) : { yaw: 0.6, pitch: 0.12, dist: 2500 };
    state.params = clone(g.defaults || {});
    state.layers = {};
    (g.layers || []).forEach(function (layer) {
      state.layers[layer.id] = true;
    });
    buildParamUI();
    buildLayerUI();
    syncSelect('generator-select', id);
    updateGeneratorDesc();
    rebuild();
  }

  function rebuild() {
    const g = activeGenerator();
    if (!g) return;
    let next = null;
    try {
      next = g.build({
        seed: state.seed,
        params: clone(state.params),
        rng: createRandom(state.seed)
      });
    } catch (err) {
      console.error('生成器构建失败：', err);
      return;
    }
    if (!next || !Array.isArray(next.particles)) {
      console.error('生成器返回数据无效：需要 { particles: [] }');
      return;
    }
    applyDecorators(next);
    model = next;
    const n = model.particles.length;
    buffers = {
      x: new Float32Array(n),
      y: new Float32Array(n),
      s: new Float32Array(n),
      d: new Float32Array(n),
      order: new Array(n)
    };
    for (let i = 0; i < n; i++) buffers.order[i] = i;
    registry.effect.forEach(function (fx) {
      if (state.effects[fx.id] && fx.onModel) fx.onModel(model, env());
    });
    updateStats();
    dirty = true;
  }

  function scheduleRebuild() {
    clearTimeout(rebuildTimer);
    rebuildTimer = setTimeout(rebuild, 120);
  }

  // 装饰器：在生成器输出上追加装饰粒子（球、星、铃等）
  function applyDecorators(target) {
    registry.decorator.forEach(function (d) {
      const st = state.decorators[d.id];
      if (!st || !st.enabled || typeof d.decorate !== 'function') return;
      try {
        const extra = d.decorate({
          model: target,
          seed: state.seed,
          params: clone(st.params),
          rng: createRandom(state.seed ^ 0x5f3759df)
        });
        if (Array.isArray(extra) && extra.length) {
          target.particles = target.particles.concat(extra);
        }
      } catch (err) {
        console.error('装饰器 ' + d.id + ' 执行失败：', err);
      }
    });
  }

  function setSeed(value) {
    state.seed = Math.max(0, Math.floor(value) || 0);
    syncSeedUI();
    rebuild();
  }

  // 恢复当前生成器的默认参数、图层、机位与特效开关
  function resetDefaults() {
    const g = activeGenerator();
    state.params = clone(g.defaults || {});
    state.layers = {};
    (g.layers || []).forEach(function (layer) {
      state.layers[layer.id] = true;
    });
    state.camera = g.camera ? clone(g.camera) : { yaw: 0.6, pitch: 0.12, dist: 2500 };
    state.cameraLocked = !!g.lockCamera;
    state.autoRotate = true;
    state.spin = 0.3;
    state.palette = {
      enabled: true,
      background: 'night',
      layers: {
        ground: '#3c4a72',
        trunk: '#a5825e',
        foliage: '#a9e6bd',
        body: '#e9f0ff',
        dark: '#1b2233',
        light: '#ffd48a',
        ornament: '#ff9d8a',
        star: '#ffe7ae'
      }
    };
    registry.effect.forEach(function (fx) {
      state.effects[fx.id] = !!fx.enabledByDefault;
    });
    registry.decorator.forEach(function (d) {
      state.decorators[d.id] = {
        enabled: !!d.enabledByDefault,
        params: clone(d.defaults || {})
      };
    });
    registry.renderer.forEach(function (r) {
      state.rendererParams[r.id] = clone(r.defaults || {});
    });
    state.display = {
      to: '朋友',
      msg: '圣诞快乐',
      from: '',
      align: 'center',
      size: 'md',
      frame: true,
      position: 'below'
    };
    initRenderer();
    refreshUI();
    rebuild();
    uiHooks.forEach(function (fn) { fn(); });
  }

  // 章节折叠：点标题收起，给操作台腾出空间
  function bindSectionToggles() {
    const root = document.querySelector('.workbench') || document.querySelector('.sidebar');
    if (!root) return;
    root.addEventListener('click', function (e) {
      const head = e.target.closest('h3');
      if (!head) return;
      const section = head.parentElement;
      if (!section || !section.classList.contains('control-section')) return;
      section.classList.toggle('collapsed');
    });
  }

  // ───────────────────────────── 渲染 ─────────────────────────────

  function loop(now) {
    const dt = lastTime ? Math.min(now - lastTime, 50) / 1000 : 0.016;
    lastTime = now;

    if (state.autoRotate && !drag && !state.cameraLocked) {
      state.camera.yaw += state.spin * dt;
      dirty = true;
    }

    registry.effect.forEach(function (fx) {
      if (state.effects[fx.id] && fx.update) {
        fx.update(dt, env());
        dirty = true;
      }
    });

    if (dirty) {
      render();
      dirty = false;
    }
    requestAnimationFrame(loop);
  }

  function render() {
    if (!model || !ctx2d) return;
    const renderer = activeRenderer();
    if (!renderer) return;

    const e = env();
    ctx2d.setTransform(1, 0, 0, 1, 0, 0);
    ctx2d.globalAlpha = 1;
    if (typeof renderer.background === 'function') {
      renderer.background(ctx2d, e);
    } else {
      ctx2d.fillStyle = renderer.background || '#faf9f5';
      ctx2d.fillRect(0, 0, width, height);
    }

    const cam = state.camera;
    const cosY = Math.cos(cam.yaw);
    const sinY = Math.sin(cam.yaw);
    const cosP = Math.cos(cam.pitch);
    const sinP = Math.sin(cam.pitch);
    const n = model.particles.length;
    const bx = buffers.x;
    const by = buffers.y;
    const bs = buffers.s;
    const bd = buffers.d;
    const order = buffers.order;
    let minD = Infinity;
    let maxD = -Infinity;

    for (let i = 0; i < n; i++) {
      const p = model.particles[i];
      const x1 = p.x * cosY + p.z * sinY;
      const z1 = -p.x * sinY + p.z * cosY;
      const y0 = p.y - view.pivotY;
      const y2 = y0 * cosP - z1 * sinP;
      const z2 = y0 * sinP + z1 * cosP;
      const d = z2 + cam.dist;
      bx[i] = x1;
      by[i] = y2;
      bd[i] = d;
      bs[i] = view.focal / (d > 1 ? d : 1);
      if (d < minD) minD = d;
      if (d > maxD) maxD = d;
    }

    order.sort(function (a, b) {
      return bd[b] - bd[a];
    });

    const span = Math.max(1, maxD - minD);
    const pal = state.palette;
    const q = {
      x: 0, y: 0, scale: 1, size: 0, t: 1,
      params: state.rendererParams[state.rendererId] || {},
      color: null
    };

    for (let k = 0; k < n; k++) {
      const i = order[k];
      const p = model.particles[i];
      if (state.layers[p.layer] === false) continue;
      const d = bd[i];
      if (d < 80) continue;
      const s = bs[i];
      const sx = view.cx + bx[i] * s;
      const sy = view.cy - by[i] * s;
      if (sx < -40 || sx > width + 40 || sy < -40 || sy > height + 40) continue;
      q.x = sx;
      q.y = sy;
      q.scale = s;
      q.size = p.size * s;
      q.t = 1 - (d - minD) / span;
      q.color = pal.enabled ? (pal.layers[p.layer] || pal.layers.body) : null;
      renderer.draw(ctx2d, p, q, e);
    }

    registry.effect.forEach(function (fx) {
      if (state.effects[fx.id] && fx.draw) fx.draw(ctx2d, e);
    });
  }

  // ───────────────────────────── UI 构建 ─────────────────────────────

  function buildSeedUI() {
    const box = sections.seed;
    if (!box) return;
    box.innerHTML =
      '<h3>种子</h3>' +
      '<input type="number" id="seed-input" class="seed-input" value="' + state.seed + '">' +
      '<div class="seed-controls">' +
      '<button class="button secondary" data-seed="-1">← 上一个</button>' +
      '<button class="button secondary" data-seed="1">下一个 →</button>' +
      '</div>' +
      '<div class="seed-controls">' +
      '<button class="button tertiary" data-seed="random">↻ 随机</button>' +
      '<button class="button secondary" data-reset>恢复默认</button>' +
      '</div>';

    box.querySelector('#seed-input').addEventListener('change', function () {
      setSeed(Number(this.value));
    });
    box.querySelectorAll('[data-seed]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const v = btn.getAttribute('data-seed');
        if (v === 'random') setSeed(Math.floor(Math.random() * 900000) + 100000);
        else setSeed(state.seed + Number(v));
      });
    });
    box.querySelector('[data-reset]').addEventListener('click', resetDefaults);
  }

  function syncSeedUI() {
    const input = document.getElementById('seed-input');
    if (input) input.value = state.seed;
  }

  function buildGeneratorUI() {
    const box = sections.generator;
    if (!box) return;
    const options = registry.generator.map(function (g) {
      return '<option value="' + g.id + '">' + g.name + '</option>';
    }).join('');
    box.innerHTML =
      '<h3>生成器</h3>' +
      '<select id="generator-select" class="select-input">' + options + '</select>' +
      '<div class="plugin-desc" id="generator-desc"></div>';
    const select = box.querySelector('#generator-select');
    select.value = state.generatorId;
    select.addEventListener('change', function () {
      activateGenerator(this.value);
    });
    updateGeneratorDesc();
  }

  function updateGeneratorDesc() {
    const el = document.getElementById('generator-desc');
    const g = activeGenerator();
    if (el && g) el.textContent = g.description || '';
  }

  function buildRendererUI() {
    const box = sections.renderer;
    if (!box) return;
    const renderer = activeRenderer();
    const controls = (renderer && renderer.controls) || [];
    const options = registry.renderer.map(function (r) {
      return '<option value="' + r.id + '">' + r.name + '</option>';
    }).join('');
    let html = '<h3>渲染器</h3>' +
      '<select id="renderer-select" class="select-input">' + options + '</select>';
    controls.forEach(function (c, i) {
      const value = getPath(state.rendererParams[state.rendererId] || {}, c.path);
      html +=
        '<div class="control-group">' +
        '<label>' + c.label + '</label>' +
        '<div class="slider-container">' +
        '<input type="range" id="rparam-' + i + '" min="' + c.min + '" max="' + c.max +
        '" step="' + c.step + '" value="' + value + '">' +
        '<span class="value-display" id="rparam-' + i + '-value">' + formatValue(value, c) + '</span>' +
        '</div></div>';
    });
    box.innerHTML = html;

    const select = box.querySelector('#renderer-select');
    select.value = state.rendererId;
    select.addEventListener('change', function () {
      state.rendererId = this.value;
      initRenderer();
      buildRendererUI();
      dirty = true;
    });

    controls.forEach(function (c, i) {
      const input = box.querySelector('#rparam-' + i);
      input.addEventListener('input', function () {
        const val = Number(this.value);
        setPath(state.rendererParams[state.rendererId], c.path, val);
        box.querySelector('#rparam-' + i + '-value').textContent = formatValue(val, c);
        dirty = true;
      });
    });
  }

  // 装饰物模块：每个装饰器一个开关 + 自己的参数
  function buildDecoratorUI() {
    const box = sections.decorator;
    if (!box || !registry.decorator.length) return;
    let html = '<h3>装饰物</h3>';
    registry.decorator.forEach(function (d) {
      const st = state.decorators[d.id];
      html +=
        '<label class="layer-item effect-item">' +
        '<input type="checkbox" data-decor="' + d.id + '"' +
        (st.enabled ? ' checked' : '') + '>' +
        d.name +
        '</label>';
      (d.controls || []).forEach(function (c, i) {
        const value = getPath(st.params, c.path);
        if (c.type === 'select') {
          html +=
            '<div class="control-group">' +
            '<label>' + c.label + '</label>' +
            '<select class="select-input" data-decor-select="' + d.id + '|' + i + '">' +
            c.options.map(function (o) {
              return '<option value="' + o.value + '"' + (o.value === value ? ' selected' : '') + '>' + o.label + '</option>';
            }).join('') +
            '</select></div>';
        } else {
          html +=
            '<div class="control-group">' +
            '<label>' + c.label + '</label>' +
            '<div class="slider-container">' +
            '<input type="range" data-decor-range="' + d.id + '|' + i + '" min="' + c.min + '" max="' + c.max +
            '" step="' + c.step + '" value="' + value + '">' +
            '<span class="value-display" data-decor-value="' + d.id + '|' + i + '">' + formatValue(value, c) + '</span>' +
            '</div></div>';
        }
      });
    });
    box.innerHTML = html;

    box.querySelectorAll('[data-decor]').forEach(function (cb) {
      cb.addEventListener('change', function () {
        state.decorators[cb.getAttribute('data-decor')].enabled = cb.checked;
        rebuild();
      });
    });

    box.querySelectorAll('[data-decor-select]').forEach(function (sel) {
      sel.addEventListener('change', function () {
        const key = sel.getAttribute('data-decor-select').split('|');
        const d = registry.decorator.find(function (x) { return x.id === key[0]; });
        const c = d.controls[Number(key[1])];
        setPath(state.decorators[key[0]].params, c.path, this.value);
        rebuild();
      });
    });

    box.querySelectorAll('[data-decor-range]').forEach(function (input) {
      input.addEventListener('input', function () {
        const key = input.getAttribute('data-decor-range').split('|');
        const d = registry.decorator.find(function (x) { return x.id === key[0]; });
        const c = d.controls[Number(key[1])];
        const val = Number(this.value);
        setPath(state.decorators[key[0]].params, c.path, val);
        box.querySelector('[data-decor-value="' + input.getAttribute('data-decor-range') + '"]').textContent = formatValue(val, c);
        scheduleRebuild();
      });
    });
  }

  function initRenderer() {
    const renderer = activeRenderer();
    if (renderer && typeof renderer.init === 'function') renderer.init(env());
  }

  function buildParamUI() {
    const box = sections.params;
    if (!box) return;
    const g = activeGenerator();
    const controls = (g && g.controls) || [];
    let html = '<h3>参数</h3>';
    controls.forEach(function (c, i) {
      const value = getPath(state.params, c.path);
      html +=
        '<div class="control-group">' +
        '<label>' + c.label + '</label>' +
        '<div class="slider-container">' +
        '<input type="range" id="param-' + i + '" min="' + c.min + '" max="' + c.max +
        '" step="' + c.step + '" value="' + value + '">' +
        '<span class="value-display" id="param-' + i + '-value">' + formatValue(value, c) + '</span>' +
        '</div></div>';
    });
    html += '<div class="model-stats" id="model-stats">—</div>';
    box.innerHTML = html;

    controls.forEach(function (c, i) {
      const input = box.querySelector('#param-' + i);
      input.addEventListener('input', function () {
        const val = Number(this.value);
        setPath(state.params, c.path, val);
        box.querySelector('#param-' + i + '-value').textContent = formatValue(val, c);
        scheduleRebuild();
      });
    });
  }

  function formatValue(value, control) {
    if (control.format === 'int') return String(Math.round(value));
    return String(value);
  }

  function buildLayerUI() {
    const box = sections.layers;
    if (!box) return;
    const g = activeGenerator();
    let html = '<h3>图层</h3><div class="layer-list">';
    ((g && g.layers) || []).forEach(function (layer) {
      html +=
        '<label class="layer-item">' +
        '<input type="checkbox" data-layer="' + layer.id + '"' +
        (state.layers[layer.id] !== false ? ' checked' : '') + '>' +
        layer.label +
        '</label>';
    });
    html += '</div>';
    box.innerHTML = html;
    box.querySelectorAll('[data-layer]').forEach(function (cb) {
      cb.addEventListener('change', function () {
        state.layers[cb.getAttribute('data-layer')] = cb.checked;
        dirty = true;
      });
    });
  }

  function buildEffectUI() {
    const box = sections.effects;
    if (!box || !registry.effect.length) return;
    let html = '<h3>特效</h3>';
    registry.effect.forEach(function (fx) {
      html +=
        '<label class="layer-item effect-item">' +
        '<input type="checkbox" data-effect="' + fx.id + '"' +
        (state.effects[fx.id] ? ' checked' : '') + '>' +
        fx.name +
        '</label>';
    });
    box.innerHTML = html;
    box.querySelectorAll('[data-effect]').forEach(function (cb) {
      cb.addEventListener('change', function () {
        const id = cb.getAttribute('data-effect');
        const fx = registry.effect.find(function (x) { return x.id === id; });
        state.effects[id] = cb.checked;
        if (fx) {
          if (cb.checked && fx.onModel && model) fx.onModel(model, env());
          if (!cb.checked && fx.disable) fx.disable(env());
        }
        dirty = true;
      });
    });
  }

  function buildPanelUI() {
    const box = sections.panels;
    if (!box) return;
    box.innerHTML = '';
    registry.panel.forEach(function (panel) {
      const div = document.createElement('div');
      div.className = 'panel-block';
      box.appendChild(div);
      panel.mount(div, api);
      if (panel.sync) {
        uiHooks.push(function () {
          panel.sync(div, api);
        });
      }
    });
    if (!registry.panel.length) box.remove();
  }

  function buildIOUI() {
    const box = sections.io;
    if (!box) return;
    box.innerHTML = '';
    registry.io.forEach(function (io) {
      const div = document.createElement('div');
      div.className = 'panel-block';
      box.appendChild(div);
      io.mount(div, api);
    });
    if (!registry.io.length) box.remove();
  }

  function syncSelect(id, value) {
    const el = document.getElementById(id);
    if (el) el.value = value;
  }

  function refreshUI() {
    buildParamUI();
    buildLayerUI();
    buildRendererUI();
    buildDecoratorUI();
    syncSeedUI();
    syncSelect('generator-select', state.generatorId);
    syncSelect('renderer-select', state.rendererId);
    document.querySelectorAll('[data-effect]').forEach(function (cb) {
      cb.checked = !!state.effects[cb.getAttribute('data-effect')];
    });
    uiHooks.forEach(function (fn) { fn(); });
    updateGeneratorDesc();
    dirty = true;
  }

  function updateSummary() {
    const el = document.getElementById('plugin-summary');
    if (!el) return;
    el.textContent =
      '插件 · 生成器 ' + registry.generator.length +
      ' / 渲染器 ' + registry.renderer.length +
      ' / 装饰器 ' + registry.decorator.length +
      ' / 特效 ' + registry.effect.length +
      ' / 面板 ' + registry.panel.length +
      ' / IO ' + registry.io.length;
  }

  function updateStats() {
    const el = document.getElementById('model-stats');
    if (!el || !model) return;
    el.textContent = '粒子 ' + model.particles.length + (model.summary ? ' · ' + model.summary : '');
  }

  function bindCamera() {
    stage.addEventListener('pointerdown', function (e) {
      downPoint = { x: e.clientX, y: e.clientY, moved: 0 };
      if (!state.cameraLocked) {
        drag = { x: e.clientX, y: e.clientY };
        if (stage.setPointerCapture) stage.setPointerCapture(e.pointerId);
      }
    });
    stage.addEventListener('pointermove', function (e) {
      if (downPoint) {
        downPoint.moved = Math.max(downPoint.moved, Math.abs(e.clientX - downPoint.x) + Math.abs(e.clientY - downPoint.y));
      }
      if (!drag) return;
      state.camera.yaw += (e.clientX - drag.x) * 0.008;
      state.camera.pitch = clamp(state.camera.pitch + (e.clientY - drag.y) * 0.005, -0.9, 0.9);
      drag.x = e.clientX;
      drag.y = e.clientY;
      dirty = true;
    });
    stage.addEventListener('pointerup', function (e) {
      if (downPoint && downPoint.moved < 6) {
        const rect = stage.getBoundingClientRect();
        const px = (e.clientX - rect.left) * (width / rect.width);
        const py = (e.clientY - rect.top) * (height / rect.height);
        clickSubs.forEach(function (fn) {
          try {
            fn(px, py);
          } catch (err) {
            console.error('画布点击回调失败：', err);
          }
        });
      }
      downPoint = null;
      drag = null;
    });
    stage.addEventListener('pointercancel', function () {
      downPoint = null;
      drag = null;
    });
    stage.addEventListener('wheel', function (e) {
      e.preventDefault();
      if (state.cameraLocked) return;
      state.camera.dist = clamp(state.camera.dist + e.deltaY * 1.2, 1600, 4200);
      dirty = true;
    }, { passive: false });
  }

  // 屏幕坐标 → 地面平面交点（世界坐标），用于场景里点击摆放
  function screenToGround(px, py, planeY) {
    const cam = state.camera;
    const cosY = Math.cos(cam.yaw);
    const sinY = Math.sin(cam.yaw);
    const cosP = Math.cos(cam.pitch);
    const sinP = Math.sin(cam.pitch);
    if (Math.abs(sinP) < 0.001) return null;
    const u = (px - view.cx) / view.focal;
    const v = -(py - view.cy) / view.focal;
    const base = planeY === undefined ? 78 : planeY;
    const lambda = cam.dist + (base - view.pivotY - v * cosP) / sinP;
    if (lambda <= 1) return null;
    const x1 = u * lambda;
    const y2 = v * lambda;
    const z2 = lambda - cam.dist;
    const y0 = y2 * cosP + z2 * sinP;
    const z1 = -y2 * sinP + z2 * cosP;
    return {
      x: x1 * cosY - z1 * sinY,
      y: view.pivotY + y0,
      z: x1 * sinY + z1 * cosY
    };
  }

  // ───────────────────────────── 预设与导出 ─────────────────────────────

  function exportPreset() {
    return {
      app: 'needle-snow-studio',
      version: 1,
      seed: state.seed,
      generatorId: state.generatorId,
      rendererId: state.rendererId,
      params: clone(state.params),
      layers: clone(state.layers),
      effects: clone(state.effects),
      decorators: clone(state.decorators),
      rendererParams: clone(state.rendererParams),
      palette: clone(state.palette),
      display: clone(state.display),
      camera: clone(state.camera),
      autoRotate: state.autoRotate,
      spin: state.spin
    };
  }

  function applyPreset(preset) {
    if (!preset || preset.app !== 'needle-snow-studio') return false;
    const g = registry.generator.find(function (x) { return x.id === preset.generatorId; });
    if (g) state.generatorId = g.id;
    const r = registry.renderer.find(function (x) { return x.id === preset.rendererId; });
    if (r) state.rendererId = r.id;
    if (g) {
      state.params = Object.assign(clone(g.defaults || {}), preset.params || {});
      state.layers = Object.assign({}, preset.layers || {});
    }
    if (preset.effects) state.effects = Object.assign({}, state.effects, preset.effects);
    if (preset.decorators) {
      registry.decorator.forEach(function (d) {
        const incoming = preset.decorators[d.id];
        if (!incoming) return;
        const cur = state.decorators[d.id] || {};
        state.decorators[d.id] = {
          enabled: incoming.enabled !== undefined ? !!incoming.enabled : !!cur.enabled,
          params: Object.assign(clone(d.defaults || {}), incoming.params || {})
        };
      });
    }
    if (preset.rendererParams) {
      registry.renderer.forEach(function (r) {
        if (preset.rendererParams[r.id]) {
          state.rendererParams[r.id] = Object.assign(clone(r.defaults || {}), preset.rendererParams[r.id]);
        }
      });
    }
    if (preset.palette) {
      state.palette.enabled = preset.palette.enabled !== false;
      if (preset.palette.background) state.palette.background = preset.palette.background;
      if (preset.palette.layers) {
        Object.assign(state.palette.layers, preset.palette.layers);
      }
    }
    if (preset.display) Object.assign(state.display, preset.display);
    if (typeof preset.seed === 'number') state.seed = Math.max(0, Math.floor(preset.seed));
    if (preset.camera) Object.assign(state.camera, preset.camera);
    if (typeof preset.autoRotate === 'boolean') state.autoRotate = preset.autoRotate;
    if (typeof preset.spin === 'number') state.spin = preset.spin;
    initRenderer();
    refreshUI();
    rebuild();
    return true;
  }

  function downloadPNG() {
    const link = document.createElement('a');
    link.download = 'needle-snow-studio-' + state.seed + '.png';
    link.href = stage.toDataURL('image/png');
    link.click();
  }

  // ───────────────────────────── 对外 API ─────────────────────────────

  const api = {
    register: register,
    mount: mount,
    getState: function () { return state; },
    getCamera: function () { return state.camera; },
    setCamera: function (patch) {
      Object.assign(state.camera, patch);
      dirty = true;
    },
    getOptions: function () {
      return { autoRotate: state.autoRotate, spin: state.spin };
    },
    setOption: function (key, value) {
      if (key === 'autoRotate') state.autoRotate = !!value;
      else if (key === 'spin') state.spin = clamp(Number(value) || 0, 0, 1);
      dirty = true;
    },
    requestRender: function () { dirty = true; },
    rebuild: rebuild,
    setSeed: setSeed,
    refreshUI: refreshUI,
    resetDefaults: resetDefaults,
    exportPreset: exportPreset,
    applyPreset: applyPreset,
    downloadPNG: downloadPNG,
    getModel: function () { return model; },
    setTheme: setTheme,
    screenToGround: screenToGround,
    onStageClick: function (fn) {
      clickSubs.push(fn);
      return function () {
        clickSubs = clickSubs.filter(function (x) { return x !== fn; });
      };
    },
    buildModel: function (id, seed, params) {
      const g = registry.generator.find(function (x) { return x.id === id; });
      if (!g) return null;
      try {
        return g.build({
          seed: seed,
          params: Object.assign(clone(g.defaults || {}), params || {}),
          rng: createRandom(seed)
        });
      } catch (err) {
        console.error('模型 ' + id + ' 构建失败：', err);
        return null;
      }
    },
    listPlugins: function () {
      return {
        generator: registry.generator.map(function (p) { return p.id; }),
        renderer: registry.renderer.map(function (p) { return p.id; }),
        effect: registry.effect.map(function (p) { return p.id; }),
        decorator: registry.decorator.map(function (p) { return p.id; }),
        panel: registry.panel.map(function (p) { return p.id; }),
        io: registry.io.map(function (p) { return p.id; })
      };
    }
  };

  global.ArtStudio = api;
})(window);
