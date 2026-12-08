/**
 * 插件 · 面板：视角
 * 契约：mount(container, api) / sync(container, api)
 * 向侧栏挂自定义控件，不依赖生成器的参数 schema。
 */
(function () {
  'use strict';

  const PRESETS = {
    front: { yaw: 0, pitch: 0.06, dist: 2500 },
    side: { yaw: 1.35, pitch: 0.08, dist: 2500 },
    top: { yaw: 0.6, pitch: 0.85, dist: 2600 },
    close: { yaw: 0.45, pitch: 0.16, dist: 1750 }
  };

  window.ArtStudio.register('panel', {
    id: 'view',
    name: '视角',

    mount: function (container, api) {
      const options = api.getOptions();
      container.innerHTML =
        '<h3>视角</h3>' +
        '<div class="control-group">' +
        '<label>旋转速度</label>' +
        '<div class="slider-container">' +
        '<input type="range" id="view-spin" min="0" max="1" step="0.05" value="' + options.spin + '">' +
        '<span class="value-display" id="view-spin-value">' + options.spin.toFixed(2) + '</span>' +
        '</div>' +
        '</div>' +
        '<label class="layer-item"><input type="checkbox" id="view-auto"' +
        (options.autoRotate ? ' checked' : '') + '> 自动旋转</label>' +
        '<div class="view-buttons">' +
        '<button class="button secondary" data-cam="front">正面</button>' +
        '<button class="button secondary" data-cam="side">侧面</button>' +
        '<button class="button secondary" data-cam="top">俯视</button>' +
        '<button class="button secondary" data-cam="close">近景</button>' +
        '</div>' +
        '<div class="plugin-desc">拖拽旋转 · 滚轮缩放</div>';

      const spin = container.querySelector('#view-spin');
      const spinValue = container.querySelector('#view-spin-value');
      spin.addEventListener('input', function () {
        api.setOption('spin', Number(this.value));
        spinValue.textContent = Number(this.value).toFixed(2);
      });

      container.querySelector('#view-auto').addEventListener('change', function () {
        api.setOption('autoRotate', this.checked);
      });

      container.querySelectorAll('[data-cam]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const preset = PRESETS[btn.getAttribute('data-cam')];
          if (preset) {
            api.setCamera(preset);
            api.requestRender();
          }
        });
      });
    },

    sync: function (container, api) {
      const options = api.getOptions();
      const spin = container.querySelector('#view-spin');
      const spinValue = container.querySelector('#view-spin-value');
      if (spin) spin.value = options.spin;
      if (spinValue) spinValue.textContent = options.spin.toFixed(2);
      const auto = container.querySelector('#view-auto');
      if (auto) auto.checked = options.autoRotate;
    }
  });
})();
