/**
 * 插件 · 面板：布置
 * 场景模式下点击画布，在地面放置模型；列表可删除单个摆件。
 */
(function () {
  'use strict';

  const LABELS = { tree: '松树', snowman: '雪人', gift: '礼物盒' };

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  window.ArtStudio.register('panel', {
    id: 'scene-panel',
    name: '布置',

    mount: function (container, api) {
      container.innerHTML =
        '<h3>布置</h3>' +
        '<div class="plugin-desc" id="sc-hint">切换到生成器「3D 场景」后，点击画面摆放</div>' +
        '<div class="control-group"><label>模型</label>' +
        '<select class="select-input" id="sc-type">' +
        '<option value="tree">松树</option>' +
        '<option value="snowman">雪人</option>' +
        '<option value="gift">礼物盒</option>' +
        '</select></div>' +
        '<div class="control-group"><label>缩放</label>' +
        '<div class="slider-container">' +
        '<input type="range" id="sc-scale" min="0.4" max="1.4" step="0.1" value="0.9">' +
        '<span class="value-display" id="sc-scale-value">0.9</span>' +
        '</div></div>' +
        '<div id="sc-list"></div>' +
        '<button class="button tertiary action-row" id="sc-clear">清空摆件</button>' +
        '<div class="plugin-desc">可拖拽旋转 · 场地 1120 × 920</div>';

      const typeSel = container.querySelector('#sc-type');
      const scaleInput = container.querySelector('#sc-scale');
      const scaleValue = container.querySelector('#sc-scale-value');
      const listBox = container.querySelector('#sc-list');
      const hint = container.querySelector('#sc-hint');

      function state() {
        return api.getState();
      }

      function items() {
        if (!Array.isArray(state().params.items)) state().params.items = [];
        return state().params.items;
      }

      function renderList() {
        const arr = items();
        if (!arr.length) {
          listBox.innerHTML = '<div class="plugin-desc">还没有摆放物</div>';
          return;
        }
        listBox.innerHTML = arr.map(function (item, index) {
          return '<div class="scene-item">' +
            '<span>' + (LABELS[item.type] || item.type) + ' · ' + Math.round(item.x) + ', ' + Math.round(item.z) + '</span>' +
            '<button data-del="' + index + '" title="删除">×</button>' +
            '</div>';
        }).join('');
      }

      listBox.addEventListener('click', function (e) {
        const btn = e.target.closest('[data-del]');
        if (!btn) return;
        const index = Number(btn.getAttribute('data-del'));
        items().splice(index, 1);
        api.rebuild();
        renderList();
      });

      scaleInput.addEventListener('input', function () {
        scaleValue.textContent = Number(this.value).toFixed(1);
      });

      container.querySelector('#sc-clear').addEventListener('click', function () {
        state().params.items = [];
        api.rebuild();
        renderList();
      });

      api.onStageClick(function (px, py) {
        if (state().generatorId !== 'scene') return;
        const hit = api.screenToGround(px, py, 78);
        if (!hit) return;
        items().push({
          type: typeSel.value,
          x: clamp(hit.x, -540, 540),
          z: clamp(hit.z, -440, 440),
          scale: Number(scaleInput.value),
          rot: (hit.x + hit.z) * 0.002
        });
        api.rebuild();
        renderList();
      });

      this.sync(container, api);
      container._sceneRender = renderList;
    },

    sync: function (container, api) {
      const st = api.getState();
      const hint = container.querySelector('#sc-hint');
      if (hint) {
        hint.textContent = st.generatorId === 'scene'
          ? '点击画面摆放 · 可拖拽旋转、滚轮缩放'
          : '切换到生成器「3D 场景」后，点击画面摆放';
      }
      if (container._sceneRender) container._sceneRender();
    }
  });
})();
