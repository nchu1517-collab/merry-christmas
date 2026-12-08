/**
 * 插件 · 开场序列：等待 → 灯线盘旋 → 粒子汇聚
 * 作为特效插件接入核心：
 *   onModel(model, env)  新模型生成 / 重播时重置时间线
 *   update(dt, env)      推进时间线，直接改写粒子位置与尺寸
 *   draw(ctx, env)       叠加灯线折线与光点头部
 *   disable(env)         关闭时把粒子还原到最终形态
 * 同时注册一个「开场」面板，提供重播按钮与阶段提示。
 */
(function () {
  'use strict';

  const WAIT = 0.8;
  const SPIRAL = 3.4;
  const CONVERGE = 1.9;
  const TOTAL = WAIT + SPIRAL + CONVERGE;

  let attached = null;
  let targets = null;
  let waiting = null;
  let lightOrder = [];
  let time = 0;
  let phase = 'idle';
  let revealed = 0;
  let paused = false;
  let lastEnv = null;
  const listeners = [];

  function hash(i) {
    const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  function easeInOutSine(t) {
    return -(Math.cos(Math.PI * t) - 1) / 2;
  }

  function setPhase(next) {
    if (next === phase) return;
    phase = next;
    listeners.forEach(function (fn) {
      fn(phase);
    });
  }

  function onModel(model) {
    attached = model;
    const ps = model.particles;
    const n = ps.length;
    targets = {
      x: new Float32Array(n),
      y: new Float32Array(n),
      z: new Float32Array(n),
      size: new Float32Array(n)
    };
    waiting = {
      x: new Float32Array(n),
      y: new Float32Array(n),
      z: new Float32Array(n)
    };
    lightOrder = [];

    for (let i = 0; i < n; i++) {
      const p = ps[i];
      targets.x[i] = p.x;
      targets.y[i] = p.y;
      targets.z[i] = p.z;
      targets.size[i] = p.size;

      // 等待位置：树体外围的球壳，指令发出后先从远处飞来
      const a = hash(i) * Math.PI * 2;
      const b = (hash(i + 91) - 0.5) * Math.PI * 0.9;
      const r = 950 + hash(i + 13) * 480;
      waiting.x[i] = Math.cos(a) * Math.cos(b) * r;
      waiting.y[i] = 470 + Math.sin(b) * r * 0.85;
      waiting.z[i] = Math.sin(a) * Math.cos(b) * r;

      p.x = waiting.x[i];
      p.y = waiting.y[i];
      p.z = waiting.z[i];
      p.size = 0; // 全部隐藏，只等灯线点亮

      if (p.layer === 'light') lightOrder.push(i);
    }

    // 灯线从底部的点出发，沿模型向上盘旋
    lightOrder.sort(function (i, j) {
      return targets.y[i] - targets.y[j];
    });

    time = 0;
    revealed = 0;
    setPhase('wait');
  }

  function update(dt, env) {
    if (!targets || !env.model) return;
    lastEnv = env;
    if (!paused) time += dt;
    const ps = env.model.particles;
    const n = ps.length;

    if (time < WAIT) {
      // 阶段一：等待。只留树底的一个光点在呼吸
      setPhase('wait');
      const pulse = 0.65 + 0.35 * Math.sin(time * 7);
      for (let i = 0; i < n; i++) {
        ps[i].x = waiting.x[i];
        ps[i].y = waiting.y[i];
        ps[i].z = waiting.z[i];
        ps[i].size = 0;
      }
      const first = lightOrder[0];
      if (first !== undefined) {
        ps[first].x = targets.x[first];
        ps[first].y = targets.y[first];
        ps[first].z = targets.z[first];
        ps[first].size = targets.size[first] * 1.8 * pulse;
      }

    } else if (time < WAIT + SPIRAL) {
      // 阶段二：灯线从一个点出发，沿模型向上盘旋；其余粒子保持在外围
      setPhase('spiral');
      const k = (time - WAIT) / SPIRAL;
      revealed = easeInOutSine(k) * (lightOrder.length - 1);

      for (let i = 0; i < n; i++) {
        const p = ps[i];
        p.x = waiting.x[i];
        p.y = waiting.y[i];
        p.z = waiting.z[i];
        p.size = 0;
      }
      for (let j = 0; j < lightOrder.length; j++) {
        if (j > revealed + 0.5) break;
        const i = lightOrder[j];
        const p = ps[i];
        p.x = targets.x[i];
        p.y = targets.y[i];
        p.z = targets.z[i];
        p.size = targets.size[i] * (revealed - j < 3 ? 2.8 : 1.9);
      }

    } else if (time < TOTAL) {
      // 阶段三：到达顶端后，粒子从外围汇聚成树
      setPhase('converge');
      const k = (time - WAIT - SPIRAL) / CONVERGE;
      for (let i = 0; i < n; i++) {
        const p = ps[i];

        // 灯线已经挂在树上，原地保留
        if (p.layer === 'light') {
          p.x = targets.x[i];
          p.y = targets.y[i];
          p.z = targets.z[i];
          p.size = targets.size[i] * 1.6;
          continue;
        }

        const delay = hash(i) * 0.32;
        const local = clamp01((k - delay) / (1 - delay));
        const ease = easeOutCubic(local);
        p.x = waiting.x[i] + (targets.x[i] - waiting.x[i]) * ease;
        p.y = waiting.y[i] + (targets.y[i] - waiting.y[i]) * ease;
        p.z = waiting.z[i] + (targets.z[i] - waiting.z[i]) * ease;

        let scale = ease;
        if (p.layer === 'star') {
          // 顶星最后出现，尺寸从 0.6 弹到 1，保持适中
          const starLocal = clamp01((k - 0.6) / 0.4);
          scale = starLocal <= 0 ? 0 : (0.6 + 0.4 * easeOutCubic(starLocal)) *
            (1 + 0.08 * Math.sin(starLocal * Math.PI));
        }
        p.size = targets.size[i] * scale;
      }

    } else {
      // 阶段四：完成
      setPhase('done');
      for (let i = 0; i < n; i++) {
        const p = ps[i];
        p.x = targets.x[i];
        p.y = targets.y[i];
        p.z = targets.z[i];
        p.size = targets.size[i];
      }
    }

    env.requestRender();
  }

  function draw(ctx, env) {
    if (!env.model || !targets) return;
    if (phase !== 'spiral' && phase !== 'converge') return;
    if (revealed <= 0) return;

    // 已点亮的灯点连成一条螺旋线
    ctx.beginPath();
    let first = true;
    const limit = phase === 'converge' ? lightOrder.length - 1 : revealed;
    for (let j = 0; j < lightOrder.length; j++) {
      if (j > limit + 0.5) break;
      const q = env.project(env.model.particles[lightOrder[j]]);
      if (first) {
        ctx.moveTo(q.x, q.y);
        first = false;
      } else {
        ctx.lineTo(q.x, q.y);
      }
    }
    const night = env.palette && env.palette.enabled && env.palette.background !== 'paper';
    ctx.strokeStyle = night ? 'rgba(255,214,140,0.5)' : 'rgba(104,99,90,0.42)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // 螺旋头部的光晕
    if (phase === 'spiral') {
      const idx = lightOrder[Math.min(lightOrder.length - 1, Math.floor(revealed))];
      if (idx !== undefined) {
        const q = env.project(env.model.particles[idx]);
        const glow = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, 26);
        glow.addColorStop(0, night ? 'rgba(255,236,180,1)' : 'rgba(255,252,236,0.95)');
        glow.addColorStop(0.35, 'rgba(255,220,150,0.55)');
        glow.addColorStop(1, 'rgba(242,232,196,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(q.x, q.y, 26, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function disable() {
    if (!attached || !targets) return;
    const ps = attached.particles;
    for (let i = 0; i < ps.length; i++) {
      ps[i].x = targets.x[i];
      ps[i].y = targets.y[i];
      ps[i].z = targets.z[i];
      ps[i].size = targets.size[i];
    }
    phase = 'idle';
    listeners.forEach(function (fn) { fn(phase); });
  }

  function restart() {
    if (!targets) return;
    time = 0;
    revealed = 0;
    paused = false;
    setPhase('wait');
  }

  // 定格到时间线上任意一秒，用于创作阶段检查每个镜头
  function seek(seconds) {
    if (!targets) return;
    paused = true;
    time = Math.max(0, Math.min(TOTAL - 0.001, seconds));
    if (lastEnv) update(0, lastEnv);
  }

  function setPaused(value) {
    paused = !!value;
    if (lastEnv) update(0, lastEnv);
  }

  window.ArtStudio.register('effect', {
    id: 'intro',
    name: '开场动画',
    enabledByDefault: true,
    onModel: onModel,
    update: update,
    draw: draw,
    disable: disable
  });

  // 开场面板：重播 + 阶段提示
  window.ArtStudio.register('panel', {
    id: 'intro-panel',
    name: '开场',

    mount: function (container, api) {
      container.innerHTML =
        '<h3>开场</h3>' +
        '<button class="button" id="intro-replay">重播开场</button>' +
        '<label class="layer-item intro-pause"><input type="checkbox" id="intro-pause"> 暂停</label>' +
        '<div class="control-group intro-seek">' +
        '<label>进度</label>' +
        '<div class="slider-container">' +
        '<input type="range" id="intro-seek" min="0" max="' + TOTAL.toFixed(1) + '" step="0.1" value="0">' +
        '<span class="value-display" id="intro-seek-value">0.0s</span>' +
        '</div>' +
        '</div>' +
        '<div class="plugin-desc" id="intro-status">—</div>';

      const statusEl = container.querySelector('#intro-status');
      const pauseBox = container.querySelector('#intro-pause');
      const seekInput = container.querySelector('#intro-seek');
      const seekValue = container.querySelector('#intro-seek-value');
      const labels = {
        idle: '未播放',
        wait: '指令已发出 · 粒子等待',
        spiral: '光点沿树形向上盘旋',
        converge: '到达顶端 · 粒子汇聚成树',
        done: '完成'
      };

      function render() {
        statusEl.textContent = labels[phase] || '—';
      }
      listeners.push(render);
      render();

      pauseBox.addEventListener('change', function () {
        setPaused(this.checked);
      });

      seekInput.addEventListener('input', function () {
        const t = Number(this.value);
        const st = api.getState();
        if (!st.effects.intro) {
          st.effects.intro = true;
          api.refreshUI();
        }
        pauseBox.checked = true;
        seek(t);
        seekValue.textContent = t.toFixed(1) + 's';
        api.requestRender();
      });

      container.querySelector('#intro-replay').addEventListener('click', function () {
        const st = api.getState();
        if (!st.effects.intro) {
          st.effects.intro = true;
          api.refreshUI();
        }
        restart();
        pauseBox.checked = false;
        seekInput.value = 0;
        seekValue.textContent = '0.0s';
        api.requestRender();
      });
    },

    sync: function (container) {
      const pauseBox = container.querySelector('#intro-pause');
      const seekInput = container.querySelector('#intro-seek');
      const seekValue = container.querySelector('#intro-seek-value');
      const shown = Math.min(TOTAL, time);
      if (pauseBox) pauseBox.checked = paused;
      if (seekInput) seekInput.value = shown.toFixed(1);
      if (seekValue) seekValue.textContent = shown.toFixed(1) + 's';
    }
  });
})();
