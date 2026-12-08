/**
 * 插件 · 导入导出：预设 JSON + PNG
 * 契约：mount(container, api)
 */
(function () {
  'use strict';

  function downloadText(filename, text) {
    const blob = new Blob([text], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1000);
  }

  async function fetchText(path) {
    const res = await fetch(path, { cache: 'no-cache' });
    if (!res.ok) throw new Error(path + ' · HTTP ' + res.status);
    return res.text();
  }

  // 把展示端页面与全部脚本内联，得到可离线打开的单文件 HTML
  async function buildStandaloneHTML(preset) {
    let page = await fetchText('display.html');
    const re = /<script src="([^"]+)"><\/script>/g;
    const sources = [];
    let match;
    while ((match = re.exec(page))) sources.push(match[1]);

    const texts = await Promise.all(sources.map(fetchText));
    sources.forEach(function (src, i) {
      page = page.replace(
        '<script src="' + src + '"></script>',
        '<script>\n' + texts[i].split('</script>').join('<\\/script>') + '\n</script>'
      );
    });

    const inject = '<script>window.__NEEDLE_PRESET__ = ' +
      JSON.stringify(preset).split('</script>').join('<\\/script>') + ';</script>';
    return page.replace('<body>', '<body>\n    ' + inject);
  }

  window.ArtStudio.register('io', {
    id: 'preset',
    name: '预设',

    mount: function (container, api) {
      container.innerHTML =
        '<h3>导入导出</h3>' +
        '<button class="button" id="io-png">下载 PNG</button>' +
        '<div class="button-row action-row">' +
        '<button class="button secondary" id="io-export">导出预设</button>' +
        '<button class="button tertiary" id="io-import">导入预设</button>' +
        '</div>' +
        '<button class="button secondary action-row" id="io-link">复制展示链接</button>' +
        '<button class="button action-row" id="io-html">导出 HTML 文件</button>' +
        '<input type="file" id="io-file" accept=".json,application/json" hidden>' +
        '<div class="plugin-desc" id="io-hint">预设包含种子、参数、图层、特效与机位</div>';

      const hint = container.querySelector('#io-hint');
      const file = container.querySelector('#io-file');

      container.querySelector('#io-png').addEventListener('click', function () {
        api.downloadPNG();
        hint.textContent = '已导出 PNG';
      });

      container.querySelector('#io-export').addEventListener('click', function () {
        const preset = api.exportPreset();
        downloadText('needle-snow-preset-' + preset.seed + '.json', JSON.stringify(preset, null, 2));
        hint.textContent = '预设已导出';
      });

      container.querySelector('#io-import').addEventListener('click', function () {
        file.click();
      });

      // 生成展示端链接：display.html?preset=...
      container.querySelector('#io-link').addEventListener('click', function () {
        const preset = api.exportPreset();
        const url = new URL('display.html', location.href);
        url.searchParams.set('preset', JSON.stringify(preset));
        const link = url.toString();
        const done = function () {
          hint.textContent = '展示链接已复制，可直接发给朋友';
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(link).then(done).catch(function () {
            window.prompt('复制展示链接', link);
          });
        } else {
          window.prompt('复制展示链接', link);
        }
      });

      // 导出单文件 HTML：展示端 + 当前预设，可离线发给朋友
      container.querySelector('#io-html').addEventListener('click', async function () {
        hint.textContent = '正在打包 HTML…';
        try {
          const preset = api.exportPreset();
          const html = await buildStandaloneHTML(preset);
          const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = 'needle-snow-' + preset.seed + '.html';
          link.click();
          setTimeout(function () {
            URL.revokeObjectURL(url);
          }, 1500);
          hint.textContent = 'HTML 已导出，可离线打开或发给朋友';
        } catch (err) {
          hint.textContent = '导出失败：' + err.message + '（需通过 http 打开操作台）';
        }
      });

      file.addEventListener('change', function () {        const picked = file.files && file.files[0];
        if (!picked) return;
        const reader = new FileReader();
        reader.onload = function () {
          try {
            const preset = JSON.parse(String(reader.result));
            const ok = api.applyPreset(preset);
            hint.textContent = ok ? '预设已导入' : '不是有效的预设文件';
          } catch (err) {
            hint.textContent = '解析失败：' + err.message;
          }
          file.value = '';
        };
        reader.readAsText(picked);
      });
    }
  });
})();
