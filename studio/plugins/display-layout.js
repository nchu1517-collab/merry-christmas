/**
 * 插件 · 面板：显示页排版
 * 编辑显示端（display.html / 导出的单文件）的落款文案与排版，
 * 配置写入预设的 display 字段，预览与导出共用同一份数据。
 */
(function () {
  'use strict';

  function value(container, id) {
    const el = container.querySelector(id);
    return el ? el.value : '';
  }

  window.ArtStudio.register('panel', {
    id: 'display-panel',
    name: '显示页',

    mount: function (container, api) {
      container.innerHTML =
        '<h3>显示页</h3>' +
        '<div class="control-group"><label>收件人</label>' +
        '<input class="text-input" id="dp-to" type="text" placeholder="朋友"></div>' +
        '<div class="control-group"><label>祝福语</label>' +
        '<input class="text-input" id="dp-msg" type="text" placeholder="圣诞快乐"></div>' +
        '<div class="control-group"><label>落款</label>' +
        '<input class="text-input" id="dp-from" type="text" placeholder="可留空"></div>' +
        '<div class="control-group"><label>对齐</label>' +
        '<select class="select-input" id="dp-align">' +
        '<option value="center">居中</option>' +
        '<option value="left">靠左</option>' +
        '<option value="right">靠右</option>' +
        '</select></div>' +
        '<div class="control-group"><label>字号</label>' +
        '<select class="select-input" id="dp-size">' +
        '<option value="sm">小</option>' +
        '<option value="md">中</option>' +
        '<option value="lg">大</option>' +
        '</select></div>' +
        '<div class="control-group"><label>落款位置</label>' +
        '<select class="select-input" id="dp-position">' +
        '<option value="below">屏幕下方</option>' +
        '<option value="inside">覆盖屏内底部</option>' +
        '<option value="free">自由浮动</option>' +
        '</select></div>' +
        '<div class="control-group"><label>弹窗位置 X</label>' +
        '<div class="slider-container">' +
        '<input type="range" id="dp-x" min="5" max="95" step="1" value="50">' +
        '<span class="value-display" id="dp-x-value">50</span></div></div>' +
        '<div class="control-group"><label>弹窗位置 Y</label>' +
        '<div class="slider-container">' +
        '<input type="range" id="dp-y" min="8" max="92" step="1" value="82">' +
        '<span class="value-display" id="dp-y-value">82</span></div></div>' +
        '<label class="layer-item"><input type="checkbox" id="dp-frame"> 显示装置边框</label>' +
        '<button class="button action-row" id="dp-open">打开显示预览</button>' +
        '<div class="plugin-desc" id="dp-hint">排版会随预设导出到显示页</div>';

      const hint = container.querySelector('#dp-hint');

      function commit() {
        const state = api.getState();
        state.display.to = value(container, '#dp-to') || '朋友';
        state.display.msg = value(container, '#dp-msg') || '圣诞快乐';
        state.display.from = value(container, '#dp-from');
        state.display.align = value(container, '#dp-align');
        state.display.size = value(container, '#dp-size');
        state.display.position = value(container, '#dp-position');
        state.display.x = Number(value(container, '#dp-x'));
        state.display.y = Number(value(container, '#dp-y'));
        state.display.frame = container.querySelector('#dp-frame').checked;
        container.querySelector('#dp-x-value').textContent = state.display.x;
        container.querySelector('#dp-y-value').textContent = state.display.y;
        hint.textContent = state.display.position === 'free'
          ? '自由浮动：在显示页可直接拖动弹窗'
          : '已记录，预览与导出时生效';
      }

      ['#dp-to', '#dp-msg', '#dp-from', '#dp-x', '#dp-y'].forEach(function (id) {
        container.querySelector(id).addEventListener('input', commit);
      });
      ['#dp-align', '#dp-size', '#dp-position', '#dp-frame'].forEach(function (id) {
        container.querySelector(id).addEventListener('change', commit);
      });

      container.querySelector('#dp-open').addEventListener('click', function () {
        commit();
        const preset = api.exportPreset();
        const url = new URL('display.html', location.href);
        url.searchParams.set('preset', JSON.stringify(preset));
        window.open(url.toString(), '_blank');
      });

      this.sync(container, api);
    },

    sync: function (container, api) {
      const d = api.getState().display;
      const set = function (id, val) {
        const el = container.querySelector(id);
        if (el) el.value = val;
      };
      set('#dp-to', d.to);
      set('#dp-msg', d.msg);
      set('#dp-from', d.from);
      set('#dp-align', d.align);
      set('#dp-size', d.size);
      set('#dp-position', d.position);
      set('#dp-x', d.x === undefined ? 50 : d.x);
      set('#dp-y', d.y === undefined ? 82 : d.y);
      const xv = container.querySelector('#dp-x-value');
      const yv = container.querySelector('#dp-y-value');
      if (xv) xv.textContent = d.x === undefined ? 50 : d.x;
      if (yv) yv.textContent = d.y === undefined ? 82 : d.y;
      const frame = container.querySelector('#dp-frame');
      if (frame) frame.checked = d.frame;
    }
  });
})();
