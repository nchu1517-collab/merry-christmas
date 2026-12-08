/**
 * 插件 · 面板：设置
 * 整站主题色（强调色 / 页面底色 / 卡片底色），写入 CSS 变量并本地记忆。
 */
(function () {
  'use strict';

  const DEFAULTS = { accent: '#d97757', page: '#f3efe6', card: '#ffffff' };

  window.ArtStudio.register('panel', {
    id: 'settings-panel',
    name: '设置',

    mount: function (container, api) {
      container.innerHTML =
        '<h3>设置</h3>' +
        '<div class="color-row"><span>强调色</span><input type="color" id="th-accent"></div>' +
        '<div class="color-row"><span>页面底色</span><input type="color" id="th-page"></div>' +
        '<div class="color-row"><span>卡片底色</span><input type="color" id="th-card"></div>' +
        '<button class="button tertiary action-row" id="th-reset">恢复默认主题</button>' +
        '<div class="plugin-desc">主题应用于操作台全部模块</div>';

      const inputs = {
        accent: container.querySelector('#th-accent'),
        page: container.querySelector('#th-page'),
        card: container.querySelector('#th-card')
      };

      function commit() {
        api.setTheme({
          accent: inputs.accent.value,
          page: inputs.page.value,
          card: inputs.card.value
        });
      }

      Object.keys(inputs).forEach(function (key) {
        inputs[key].addEventListener('input', commit);
      });

      container.querySelector('#th-reset').addEventListener('click', function () {
        api.setTheme(DEFAULTS);
        this.sync(container, api);
      }.bind(this));

      this.sync(container, api);
    },

    sync: function (container, api) {
      const t = api.getState().theme;
      const set = function (id, val) {
        const el = container.querySelector(id);
        if (el) el.value = val;
      };
      set('#th-accent', t.accent);
      set('#th-page', t.page);
      set('#th-card', t.card);
    }
  });
})();
