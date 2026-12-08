/**
 * 插件 · 面板：色彩
 * 控制背景主题（星雪夜 / 纸白）与各图层颜色，写入预设 palette。
 */
(function () {
  'use strict';

  const LAYER_LABELS = [
    { key: 'foliage', label: '针叶' },
    { key: 'body', label: '雪身' },
    { key: 'ground', label: '地面' },
    { key: 'trunk', label: '树干' },
    { key: 'dark', label: '深色' },
    { key: 'light', label: '灯串' },
    { key: 'ornament', label: '装饰物' },
    { key: 'star', label: '顶星' }
  ];

  window.ArtStudio.register('panel', {
    id: 'palette-panel',
    name: '色彩',

    mount: function (container, api) {
      let html =
        '<h3>色彩</h3>' +
        '<div class="control-group"><label>背景</label>' +
        '<select class="select-input" id="pal-bg">' +
        '<option value="klein">克莱因蓝</option>' +
        '<option value="night">星雪夜</option>' +
        '<option value="paper">纸白</option>' +
        '</select></div>' +
        '<label class="layer-item effect-item"><input type="checkbox" id="pal-on"> 启用彩色</label>';

      LAYER_LABELS.forEach(function (item) {
        html +=
          '<div class="color-row"><span>' + item.label + '</span>' +
          '<input type="color" data-pal="' + item.key + '"></div>';
      });
      container.innerHTML = html;

      const bg = container.querySelector('#pal-bg');
      const on = container.querySelector('#pal-on');
      const pal = api.getState().palette;

      function commit() {
        const pal = api.getState().palette;
        pal.background = bg.value;
        pal.enabled = on.checked;
        container.querySelectorAll('[data-pal]').forEach(function (input) {
          pal.layers[input.getAttribute('data-pal')] = input.value;
        });
        api.requestRender();
      }

      bg.addEventListener('change', function () {
        if (bg.value !== 'paper') {
          on.checked = true;
        }
        commit();
      });
      on.addEventListener('change', commit);
      container.querySelectorAll('[data-pal]').forEach(function (input) {
        input.addEventListener('input', commit);
      });

      this.sync(container, api);
    },

    sync: function (container, api) {
      const pal = api.getState().palette;
      const bg = container.querySelector('#pal-bg');
      const on = container.querySelector('#pal-on');
      if (bg) bg.value = pal.background;
      if (on) on.checked = !!pal.enabled;
      container.querySelectorAll('[data-pal]').forEach(function (input) {
        const key = input.getAttribute('data-pal');
        input.value = pal.layers[key] || '#ffffff';
      });
    }
  });
})();
