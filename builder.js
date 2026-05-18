(function(){
  const THEMES = {
    clean: { pageBg: '#f4f4f5', panelBg: '#ffffff', tileBg: '#f3f4f6', tileBorder: '#d1d5db', tileText: '#111827' },
    dark:  { pageBg: '#3d4149', panelBg: '#4b5059', tileBg: '#5c6370', tileBorder: '#737a85', tileText: '#f3f4f6' }
  };

  const SIZE_MAP = {
    '1x1': { w: 1, h: 1 },
    '1x2': { w: 1, h: 2 },
    '1x3': { w: 1, h: 3 },
    '1x4': { w: 1, h: 4 },
    '2x1': { w: 2, h: 1 },
    '2x2': { w: 2, h: 2 },
    '2x3': { w: 2, h: 3 },
    '2x4': { w: 2, h: 4 },
    '3x1': { w: 3, h: 1 },
    '3x2': { w: 3, h: 2 },
    '3x3': { w: 3, h: 3 },
    '3x4': { w: 3, h: 4 },
    '4x1': { w: 4, h: 1 },
    '4x2': { w: 4, h: 2 },
    '4x3': { w: 4, h: 3 },
    '4x4': { w: 4, h: 4 }
  };

  const TEXT_POS = {
    top: 'flex-start',
    middle: 'center',
    bottom: 'flex-end'
  };

  const FONT_FAMILY_OPTIONS = [
    'system-ui',
    'Georgia, serif',
    "'Courier New', monospace",
    "'Trebuchet MS', sans-serif"
  ];

  const DEFAULT_BENTO_FONT_FAMILY = 'system-ui';
  const DEFAULT_BENTO_FONT_SIZE = 16;

  const state = {
    style: {
      theme: 'clean'
    },
    bentos: [
      {
        name: 'Bento 1',
        text: 'Mon premier bento',
        size: '2x2',
        fontFamily: DEFAULT_BENTO_FONT_FAMILY,
        fontSize: DEFAULT_BENTO_FONT_SIZE,
        textPos: 'middle',
        bgType: 'color',
        bgValue: '#dbeafe',
        pixelMode: 'normal',
        collapsed: false,
        url: ''
      }
    ]
  };

  const fields = {
    theme: document.getElementById('theme'),
    bandoList: document.getElementById('bando-list'),
    importFile: document.getElementById('import-json-file'),
    preview: document.getElementById('preview')
  };

  function escapeHtml(value){
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  const colorParserCanvas = document.createElement('canvas');
  colorParserCanvas.width = 1;
  colorParserCanvas.height = 1;
  const colorParserCtx = colorParserCanvas.getContext('2d');

  function parseCssColorToRgb(input){
    if(!colorParserCtx) return null;
    const raw = String(input || '').trim();
    if(!raw) return null;

    colorParserCtx.fillStyle = '#000000';
    colorParserCtx.fillStyle = raw;
    const normalized = colorParserCtx.fillStyle;
    if(typeof normalized !== 'string' || !normalized) return null;

    if(normalized[0] === '#'){
      if(normalized.length === 4){
        const r = parseInt(normalized[1] + normalized[1], 16);
        const g = parseInt(normalized[2] + normalized[2], 16);
        const b = parseInt(normalized[3] + normalized[3], 16);
        return { r: r, g: g, b: b };
      }
      if(normalized.length === 7){
        const r = parseInt(normalized.slice(1, 3), 16);
        const g = parseInt(normalized.slice(3, 5), 16);
        const b = parseInt(normalized.slice(5, 7), 16);
        return { r: r, g: g, b: b };
      }
      return null;
    }

    const match = normalized.match(/rgba?\(([^)]+)\)/);
    if(!match) return null;
    const parts = match[1].split(',').map(function(v){ return Number(v.trim()); });
    if(parts.length < 3 || parts.some(function(n){ return !Number.isFinite(n); })) return null;
    return { r: parts[0], g: parts[1], b: parts[2] };
  }

  function srgbToLinear(channel){
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  }

  function luminanceFromRgb(rgb){
    if(!rgb) return 0;
    const r = srgbToLinear(rgb.r);
    const g = srgbToLinear(rgb.g);
    const b = srgbToLinear(rgb.b);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  function contrastTextColorFromLuminance(l){
    return l > 0.55 ? '#111111' : '#ffffff';
  }

  function textColorForBackgroundColor(bgColor, fallback){
    const rgb = parseCssColorToRgb(bgColor);
    if(!rgb) return fallback || '#ffffff';
    return contrastTextColorFromLuminance(luminanceFromRgb(rgb));
  }

  function toHexColor(rgb){
    if(!rgb) return null;
    function part(v){
      const n = Math.max(0, Math.min(255, Math.round(Number(v) || 0)));
      return n.toString(16).padStart(2, '0');
    }
    return '#' + part(rgb.r) + part(rgb.g) + part(rgb.b);
  }

  function colorInputValue(raw, fallback){
    const rgb = parseCssColorToRgb(raw);
    const hex = toHexColor(rgb);
    return hex || fallback || '#e5e7eb';
  }

  function analyzeImageLuminance(dataUrl, callback){
    const img = new Image();
    img.onload = function(){
      const w = 24;
      const h = 24;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if(!ctx){
        callback(0);
        return;
      }

      ctx.drawImage(img, 0, 0, w, h);
      const data = ctx.getImageData(0, 0, w, h).data;
      let sum = 0;
      let count = 0;
      for(let i = 0; i < data.length; i += 4){
        const alpha = data[i + 3] / 255;
        if(alpha <= 0) continue;
        const l = luminanceFromRgb({ r: data[i], g: data[i + 1], b: data[i + 2] });
        sum += l * alpha;
        count += alpha;
      }

      callback(count > 0 ? (sum / count) : 0);
    };
    img.onerror = function(){ callback(0); };
    img.src = dataUrl;
  }

  function refreshImageTextColors(){
    state.bentos.forEach(function(item){
      if(item.bgType !== 'image') return;
      if(!(item.bgValue || '').trim()) return;
      analyzeImageLuminance(item.bgValue, function(l){
        item.textColor = contrastTextColorFromLuminance(l);
        renderPreview();
      });
    });
  }

  function normalizeBento(raw, fallbackStyle){
    const safeSize = SIZE_MAP[raw && raw.size] ? raw.size : '2x1';
    const safeTextPos = TEXT_POS[raw && raw.textPos] ? raw.textPos : 'middle';
    const safeBgType = raw && raw.bgType === 'image' ? 'image' : 'color';
    const safeUrl = String((raw && raw.url) || '');
    const fallbackFontFamily = FONT_FAMILY_OPTIONS.indexOf(String((fallbackStyle && fallbackStyle.fontFamily) || '')) >= 0
      ? String(fallbackStyle.fontFamily)
      : DEFAULT_BENTO_FONT_FAMILY;
    const fallbackFontSizeRaw = Number((fallbackStyle && fallbackStyle.fontSize) || DEFAULT_BENTO_FONT_SIZE);
    const fallbackFontSize = Number.isFinite(fallbackFontSizeRaw)
      ? Math.max(12, Math.min(32, fallbackFontSizeRaw))
      : DEFAULT_BENTO_FONT_SIZE;
    const requestedFontFamily = String((raw && raw.fontFamily) || '');
    const safeFontFamily = FONT_FAMILY_OPTIONS.indexOf(requestedFontFamily) >= 0
      ? requestedFontFamily
      : fallbackFontFamily;
    const requestedFontSize = Number(raw && raw.fontSize);
    const safeFontSize = Number.isFinite(requestedFontSize)
      ? Math.max(12, Math.min(32, requestedFontSize))
      : fallbackFontSize;
    const safeName = String((raw && raw.name) || '').trim() || 'Bento';
    const safePixelMode = raw && (raw.pixelMode === 'pixel' || raw.pixelArt === true)
      ? 'pixel'
      : 'normal';
    const safeCollapsed = Boolean(raw && raw.collapsed === true);

    return {
      name: safeName,
      text: String((raw && raw.text) || ''),
      size: safeSize,
      fontFamily: safeFontFamily,
      fontSize: safeFontSize,
      textPos: safeTextPos,
      bgType: safeBgType,
      bgValue: String((raw && raw.bgValue) || (safeBgType === 'color' ? '#e5e7eb' : '')),
      pixelMode: safePixelMode,
      collapsed: safeCollapsed,
      textColor: (raw && raw.textColor) === '#111111' ? '#111111' : '#ffffff',
      url: safeUrl
    };
  }

  function createDefaultBento(name){
    return normalizeBento({
      name: name || 'Nouveau bento',
      text: 'Nouveau bento',
      size: '2x1',
      fontFamily: DEFAULT_BENTO_FONT_FAMILY,
      fontSize: DEFAULT_BENTO_FONT_SIZE,
      textPos: 'middle',
      bgType: 'color',
      bgValue: '#e5e7eb',
      pixelMode: 'normal',
      collapsed: false,
      url: ''
    });
  }

  function imageClassForBento(b){
    return b.pixelMode === 'pixel' ? 'bento-bg-image is-pixel-art' : 'bento-bg-image';
  }

  function sanitizeLinkUrl(rawUrl){
    const value = String(rawUrl || '').trim();
    if(!value) return '';
    try {
      const parsed = new URL(value, window.location.href);
      const protocol = String(parsed.protocol || '').toLowerCase();
      if(protocol === 'http:' || protocol === 'https:' || protocol === 'mailto:' || protocol === 'tel:'){
        return parsed.href;
      }
    } catch (_err) {}
    return '';
  }

  function computeBentoTextColor(b, theme){
    if(b.bgType === 'color'){
      return textColorForBackgroundColor(b.bgValue || theme.tileBg, '#ffffff');
    }
    return b.textColor === '#111111' ? '#111111' : '#ffffff';
  }

  function resolveThemeName(themeName){
    const raw = String(themeName || 'clean');
    if(raw === 'auto'){
      if(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) return 'dark';
      return 'clean';
    }
    return THEMES[raw] ? raw : 'clean';
  }

  function activeTheme(){
    return THEMES[resolveThemeName(state.style.theme)] || THEMES.clean;
  }

  function applyTheme(){
    const t = activeTheme();
    document.body.style.background = t.pageBg;
    const wrap = document.querySelector('.preview-wrap');
    if(wrap){
      wrap.style.background = t.panelBg;
      wrap.style.borderColor = t.tileBorder;
      wrap.style.color = t.tileText;
    }
  }

  function updatePreviewCellSize(){
    const grid = fields.preview.querySelector('.bento-grid');
    if(!grid) return;
    const cell = grid.getBoundingClientRect().width / 4;
    if(cell > 0) grid.style.setProperty('--cell', cell + 'px');
  }

  function renderPreview(){
    const theme = activeTheme();

    const items = state.bentos.map(function(b){
      const size = SIZE_MAP[b.size] || SIZE_MAP['2x1'];
      const rawText = String(b.text || '');
      const hasText = rawText.trim().length > 0;
      const text = escapeHtml(rawText).replace(/\r?\n/g, '<br>');
      const justify = TEXT_POS[b.textPos] || TEXT_POS.middle;
      const textColor = computeBentoTextColor(b, theme);
      const textShadow = textColor === '#111111'
        ? '0 1px 2px rgba(255,255,255,0.35)'
        : '0 1px 3px rgba(0,0,0,0.6)';
      const textBandBg = textColor === '#111111'
        ? 'rgba(255,255,255,0.08)'
        : 'rgba(0,0,0,0.10)';
      const backgroundStyle = b.bgType === 'color' && (b.bgValue || '').trim()
        ? 'background:' + escapeHtml(b.bgValue) + ';'
        : '';
      const imageLayer = b.bgType === 'image' && (b.bgValue || '').trim()
        ? '<img class="' + imageClassForBento(b) + '" src="' + escapeHtml(b.bgValue) + '" alt="fond bento">'
        : '';

      const style =
        '--w:' + size.w + ';' +
        '--h:' + size.h + ';' +
        '--text-pos:' + justify + ';' +
        backgroundStyle;
      const textStyle =
        'font-family:' + escapeHtml(b.fontFamily || DEFAULT_BENTO_FONT_FAMILY) + ';' +
        'font-size:' + Number(b.fontSize || DEFAULT_BENTO_FONT_SIZE) + 'px;' +
        'color:' + textColor + ';' +
        'text-shadow:' + textShadow + ';' +
        'background:' + textBandBg + ';';
      const textLayer = hasText ? '<span class="bento-text" style="' + textStyle + '">' + text + '</span>' : '';

      const safeUrl = sanitizeLinkUrl(b.url);
      const isClickable = Boolean(safeUrl);
      if(isClickable){
        const url = escapeHtml(safeUrl);
        const linkLabel = escapeHtml(String((b.name || '').trim() || 'Lien bento'));
        return '<a class="bento-tile bento-custom" style="' + style + '" href="' + url + '" target="_blank" rel="noopener" aria-label="' + linkLabel + '">' + imageLayer + textLayer + '</a>';
      }

      return '<div class="bento-tile bento-custom" style="' + style + '">' + imageLayer + textLayer + '</div>';
    }).join('');

    fields.preview.innerHTML = '' +
      '<div class="bento-grid" style="--tile-bg:' + theme.tileBg + ';--tile-border:' + theme.tileBorder + ';--tile-text:' + theme.tileText + '">' +
        items +
      '</div>';

    updatePreviewCellSize();
    applyTheme();
  }

  function bentoTileMarkup(b, theme){
    const size = SIZE_MAP[b.size] || SIZE_MAP['2x1'];
    const rawText = String(b.text || '');
    const hasText = rawText.trim().length > 0;
    const text = escapeHtml(rawText).replace(/\r?\n/g, '<br>');
    const justify = TEXT_POS[b.textPos] || TEXT_POS.middle;
    const textColor = computeBentoTextColor(b, theme);
    const textShadow = textColor === '#111111'
      ? '0 1px 2px rgba(255,255,255,0.35)'
      : '0 1px 3px rgba(0,0,0,0.6)';
    const textBandBg = textColor === '#111111'
      ? 'rgba(255,255,255,0.08)'
      : 'rgba(0,0,0,0.10)';
    const backgroundStyle = b.bgType === 'color' && (b.bgValue || '').trim()
      ? 'background:' + escapeHtml(b.bgValue) + ';'
      : '';
    const imageLayer = b.bgType === 'image' && (b.bgValue || '').trim()
      ? '<img class="' + imageClassForBento(b) + '" src="' + escapeHtml(b.bgValue) + '" alt="fond bento">'
      : '';

    const style =
      '--w:' + size.w + ';' +
      '--h:' + size.h + ';' +
      '--text-pos:' + justify + ';' +
      backgroundStyle;
    const textStyle =
      'font-family:' + escapeHtml(b.fontFamily || DEFAULT_BENTO_FONT_FAMILY) + ';' +
      'font-size:' + Number(b.fontSize || DEFAULT_BENTO_FONT_SIZE) + 'px;' +
      'color:' + textColor + ';' +
      'text-shadow:' + textShadow + ';' +
      'background:' + textBandBg + ';';
    const textLayer = hasText ? '<span class="bento-text" style="' + textStyle + '">' + text + '</span>' : '';

    const safeUrl = sanitizeLinkUrl(b.url);
    const isClickable = Boolean(safeUrl);
    if(isClickable){
      const url = escapeHtml(safeUrl);
      const linkLabel = escapeHtml(String((b.name || '').trim() || 'Lien bento'));
      return '<a class="bento-tile bento-custom" style="' + style + '" href="' + url + '" target="_blank" rel="noopener" aria-label="' + linkLabel + '">' + imageLayer + textLayer + '</a>';
    }

    return '<div class="bento-tile bento-custom" style="' + style + '">' + imageLayer + textLayer + '</div>';
  }

  function buildPublishCss(themeMode){
    const mode = themeMode === 'auto' ? 'auto' : (THEMES[themeMode] ? themeMode : 'clean');
    const clean = THEMES.clean;
    const dark = THEMES.dark;
    const fixed = THEMES[mode] || THEMES.clean;

    const themeVars = mode === 'auto'
      ? '' +
        ':root {\n' +
        '  --page-bg: ' + clean.pageBg + ';\n' +
        '  --panel-bg: ' + clean.panelBg + ';\n' +
        '  --tile-bg: ' + clean.tileBg + ';\n' +
        '  --tile-border: ' + clean.tileBorder + ';\n' +
        '  --tile-text: ' + clean.tileText + ';\n' +
        '}\n' +
        '@media (prefers-color-scheme: dark) {\n' +
        '  :root {\n' +
        '    --page-bg: ' + dark.pageBg + ';\n' +
        '    --panel-bg: ' + dark.panelBg + ';\n' +
        '    --tile-bg: ' + dark.tileBg + ';\n' +
        '    --tile-border: ' + dark.tileBorder + ';\n' +
        '    --tile-text: ' + dark.tileText + ';\n' +
        '  }\n' +
        '}\n'
      : '' +
        ':root {\n' +
        '  --page-bg: ' + fixed.pageBg + ';\n' +
        '  --panel-bg: ' + fixed.panelBg + ';\n' +
        '  --tile-bg: ' + fixed.tileBg + ';\n' +
        '  --tile-border: ' + fixed.tileBorder + ';\n' +
        '  --tile-text: ' + fixed.tileText + ';\n' +
        '}\n';

    return '' +
      '* { box-sizing: border-box; }\n' +
      'html, body { margin: 0; padding: 0; }\n' +
      themeVars +
      'body {\n' +
      '  font-family: system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif;\n' +
      '  background: var(--page-bg);\n' +
      '  color: var(--tile-text);\n' +
      '  padding: 12px;\n' +
      '}\n' +
      '.preview-wrap {\n' +
      '  width: min(380px, calc(100vw - 24px));\n' +
      '  margin: 0 auto;\n' +
      '  border: 1px solid var(--tile-border);\n' +
      '  border-radius: 10px;\n' +
      '  background: var(--panel-bg);\n' +
      '  color: var(--tile-text);\n' +
      '  padding: 12px;\n' +
      '}\n' +
      '.bento-grid {\n' +
      '  --grid-width: calc(min(380px, calc(100vw - 24px)) - 26px);\n' +
      '  display: grid;\n' +
      '  grid-template-columns: repeat(4, minmax(0, 1fr));\n' +
      '  grid-auto-rows: calc(var(--grid-width) / 4);\n' +
      '}\n' +
      '.bento-tile {\n' +
      '  margin: 4px;\n' +
      '  border: 1px solid var(--tile-border);\n' +
      '  border-radius: 10px;\n' +
      '  background: var(--tile-bg);\n' +
      '  color: var(--tile-text);\n' +
      '  text-decoration: none;\n' +
      '  display: flex;\n' +
      '  flex-direction: column;\n' +
      '  align-items: stretch;\n' +
      '  justify-content: var(--text-pos, center);\n' +
      '  text-align: center;\n' +
      '  padding: 0;\n' +
      '  overflow: hidden;\n' +
      '  white-space: normal;\n' +
      '  word-break: break-word;\n' +
      '}\n' +
      '.bento-custom {\n' +
      '  grid-column: span var(--w, 2);\n' +
      '  grid-row: span var(--h, 1);\n' +
      '  position: relative;\n' +
      '  isolation: isolate;\n' +
      '}\n' +
      '.bento-bg-image {\n' +
      '  position: absolute;\n' +
      '  inset: 0;\n' +
      '  width: 100%;\n' +
      '  height: 100%;\n' +
      '  object-fit: cover;\n' +
      '  pointer-events: none;\n' +
      '  z-index: 0;\n' +
      '}\n' +
      '.bento-bg-image.is-pixel-art {\n' +
      '  image-rendering: pixelated;\n' +
      '  image-rendering: crisp-edges;\n' +
      '}\n' +
      '.bento-text {\n' +
      '  position: relative;\n' +
      '  z-index: 1;\n' +
      '  width: 100%;\n' +
      '  text-align: center;\n' +
      '  padding: 5px 0;\n' +
      '  backdrop-filter: blur(8px);\n' +
      '  -webkit-backdrop-filter: blur(8px);\n' +
      '}\n';
  }

  function buildPublishHtml(items){
    return '' +
      '<!doctype html>\n' +
      '<html lang="fr">\n' +
      '<head>\n' +
      '  <meta charset="utf-8">\n' +
      '  <meta name="viewport" content="width=device-width,initial-scale=1">\n' +
      '  <title>Bento</title>\n' +
      '  <link rel="stylesheet" href="styles.css">\n' +
      '</head>\n' +
      '<body>\n' +
      '  <main class="preview-wrap">\n' +
      '    <div class="bento-grid">\n' +
      items + '\n' +
      '    </div>\n' +
      '  </main>\n' +
      '</body>\n' +
      '</html>\n';
  }

  function parseDataUrlImage(dataUrl){
    const raw = String(dataUrl || '');
    const match = raw.match(/^data:(image\/[a-z0-9.+-]+);base64,([a-z0-9+/=\s]+)$/i);
    if(!match) return null;

    const mime = String(match[1] || '').toLowerCase();
    const base64 = String(match[2] || '').replace(/\s+/g, '');
    if(!mime || !base64) return null;

    const extByMime = {
      'image/png': 'png',
      'image/jpeg': 'jpg',
      'image/jpg': 'jpg',
      'image/webp': 'webp',
      'image/gif': 'gif',
      'image/svg+xml': 'svg',
      'image/avif': 'avif',
      'image/bmp': 'bmp'
    };
    const ext = extByMime[mime] || 'img';

    return { mime: mime, base64: base64, ext: ext };
  }

  function mimeFromImagePath(path){
    const value = String(path || '').toLowerCase();
    if(/\.png$/i.test(value)) return 'image/png';
    if(/\.jpe?g$/i.test(value)) return 'image/jpeg';
    if(/\.webp$/i.test(value)) return 'image/webp';
    if(/\.gif$/i.test(value)) return 'image/gif';
    if(/\.svg$/i.test(value)) return 'image/svg+xml';
    if(/\.avif$/i.test(value)) return 'image/avif';
    if(/\.bmp$/i.test(value)) return 'image/bmp';
    return 'application/octet-stream';
  }

  async function hydrateZipImageReferences(parsed, zip){
    const list = Array.isArray(parsed && parsed.bentos)
      ? parsed.bentos
      : (Array.isArray(parsed && parsed.bandos) ? parsed.bandos : []);

    for(let i = 0; i < list.length; i += 1){
      const item = list[i];
      if(!item || item.bgType !== 'image') continue;

      const rawBg = String(item.bgValue || '').trim();
      if(!rawBg) continue;
      if(/^data:image\//i.test(rawBg)) continue;

      const candidates = [rawBg, rawBg.replace(/^\.\//, '')];
      let imageEntry = null;
      for(let j = 0; j < candidates.length; j += 1){
        const name = candidates[j];
        if(!name) continue;
        const found = zip.file(name);
        if(found){
          imageEntry = found;
          break;
        }
      }

      if(!imageEntry){
        throw new Error('Image introuvable dans le zip: ' + rawBg);
      }

      const base64 = await imageEntry.async('base64');
      const mime = mimeFromImagePath(rawBg);
      item.bgValue = 'data:' + mime + ';base64,' + base64;
    }
  }

  function prepareExportBentosWithAssets(zip, bentos){
    const usedDataUrls = new Map();
    let imageIndex = 1;

    return bentos.map(function(b){
      if(b.bgType !== 'image') return Object.assign({}, b);

      const rawBg = String(b.bgValue || '').trim();
      if(!rawBg) return Object.assign({}, b);

      const parsed = parseDataUrlImage(rawBg);
      if(!parsed) return Object.assign({}, b);

      if(!usedDataUrls.has(rawBg)){
        const number = String(imageIndex).padStart(2, '0');
        const fileName = 'assets/image-' + number + '.' + parsed.ext;
        zip.file(fileName, parsed.base64, { base64: true });
        usedDataUrls.set(rawBg, fileName);
        imageIndex += 1;
      }

      return Object.assign({}, b, { bgValue: usedDataUrls.get(rawBg) });
    });
  }

  function downloadBlob(blob, fileName){
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function exportBandoPackage(){
    if(typeof window.JSZip !== 'function'){
      alert('Export package indisponible: JSZip non charge.');
      return;
    }

    const mode = state.style.theme === 'auto' ? 'auto' : resolveThemeName(state.style.theme);
    const theme = THEMES[mode === 'auto' ? 'clean' : mode] || THEMES.clean;
    const zip = new window.JSZip();
    const exportBentos = prepareExportBentosWithAssets(zip, state.bentos);
    const items = exportBentos.map(function(b){ return bentoTileMarkup(b, theme); }).join('');
    zip.file('index.html', buildPublishHtml(items));
    zip.file('styles.css', buildPublishCss(mode));
    zip.file('config.json', exportStateAsJson(exportBentos));
    zip.file('README.txt', 'Publie ce dossier tel quel sur GitHub Pages.\nPour re-editer, reimporte uniquement Bento.zip dans le builder.\n');

    const blob = await zip.generateAsync({ type: 'blob' });
    downloadBlob(blob, 'Bento.zip');
  }

  function applyImportedState(raw){
    importStateFromJson(raw);
    syncFieldsFromState();
    renderBandoEditor();
    renderPreview();
  }

  async function importStateFromZipFile(file){
    if(typeof window.JSZip !== 'function'){
      throw new Error('Import zip indisponible: JSZip non charge.');
    }

    const zip = await window.JSZip.loadAsync(file);
    const preferred = ['config.json', 'bento-config.json', 'state.json'];
    let entry = null;

    for(let i = 0; i < preferred.length; i += 1){
      if(zip.file(preferred[i])){
        entry = zip.file(preferred[i]);
        break;
      }
    }

    if(!entry){
      const all = Object.keys(zip.files).filter(function(name){
        return !zip.files[name].dir && /\.json$/i.test(name);
      });
      if(all.length > 0) entry = zip.file(all[0]);
    }

    if(!entry) throw new Error('Aucun fichier JSON trouve dans le zip.');
    const raw = await entry.async('string');
    const parsed = JSON.parse(raw);
    await hydrateZipImageReferences(parsed, zip);
    applyImportedState(JSON.stringify(parsed));
  }

  function sizeOption(current, value){
    return '<option value="' + value + '"' + (current === value ? ' selected' : '') + '>' + value + '</option>';
  }

  function textPosOption(current, value, label){
    return '<option value="' + value + '"' + (current === value ? ' selected' : '') + '>' + label + '</option>';
  }

  function fontFamilyOption(current, value, label){
    return '<option value="' + value + '"' + (current === value ? ' selected' : '') + '>' + label + '</option>';
  }

  function bgTypeOption(current, value, label){
    return '<option value="' + value + '"' + (current === value ? ' selected' : '') + '>' + label + '</option>';
  }

  function pixelModeOption(current, value, label){
    return '<option value="' + value + '"' + (current === value ? ' selected' : '') + '>' + label + '</option>';
  }

  function backgroundValueField(b){
    if(b.bgType === 'image'){
      return '<div class="field grow">' +
        '<div class="bando-img-row">' +
          '<button class="btn bando-bg-btn" type="button">Choisir</button>' +
        '</div>' +
        '<input class="bando-bg-file" type="file" accept="image/*" style="display:none">' +
      '</div>';
    }

    return '<div class="field grow"><label>Couleur fond</label><input class="bando-bg-value" type="color" value="' + escapeHtml(colorInputValue(b.bgValue, '#e5e7eb')) + '"></div>';
  }

  function bentoEditorRow(index, b){
    const hasImg = (b.bgValue || '').indexOf('data:image') === 0;
    const imgLabel = hasImg ? 'image chargee' : 'Aucune';
    const imageNameRow = b.bgType === 'image'
      ? '<span class="bando-img-name">' + imgLabel + '</span>'
      : '';
    const bentoName = escapeHtml(String(b.name || ('Bento ' + (index + 1))));
    const isCollapsed = Boolean(b.collapsed);
    const body = isCollapsed
      ? ''
      : '' +
        '<div class="bando-section">' +
          '<div class="bando-section-title">Texte (optionnel)</div>' +
          '<div class="row wrap">' +
            '<div class="field grow"><textarea class="bando-text" rows="2" placeholder="Ligne 1&#10;Ligne 2">' + escapeHtml(b.text || '') + '</textarea></div>' +
          '</div>' +
          '<div class="row wrap">' +
            '<div class="field grow"><label>Position</label><select class="bando-text-pos">' +
              textPosOption(b.textPos, 'top', 'Haut') +
              textPosOption(b.textPos, 'middle', 'Milieu') +
              textPosOption(b.textPos, 'bottom', 'Bas') +
            '</select></div>' +
            '<div class="field grow"><label>Police</label><select class="bando-font-family">' +
              fontFamilyOption(b.fontFamily, 'system-ui', 'System') +
              fontFamilyOption(b.fontFamily, 'Georgia, serif', 'Georgia') +
              fontFamilyOption(b.fontFamily, "'Courier New', monospace", 'Courier') +
              fontFamilyOption(b.fontFamily, "'Trebuchet MS', sans-serif", 'Trebuchet') +
            '</select></div>' +
            '<div class="field grow"><label>Taille (px)</label><input class="bando-font-size" type="number" min="12" max="32" step="1" value="' + Number(b.fontSize || DEFAULT_BENTO_FONT_SIZE) + '"></div>' +
          '</div>' +
        '</div>' +

        '<div class="bando-section">' +
          '<div class="bando-section-title">Fond</div>' +
          '<div class="row wrap">' +
            '<div class="field grow"><label>Type</label><select class="bando-bg-type">' +
              bgTypeOption(b.bgType, 'color', 'Couleur') +
              bgTypeOption(b.bgType, 'image', 'Image') +
            '</select></div>' +
            backgroundValueField(b) +
            '<div class="field grow"><label>Mode image</label><select class="bando-pixel-mode">' +
              pixelModeOption(b.pixelMode, 'normal', 'Normal') +
              pixelModeOption(b.pixelMode, 'pixel', 'Pixel art') +
            '</select></div>' +
          '</div>' +
          imageNameRow +
        '</div>' +

        '<div class="bando-section">' +
          '<div class="bando-section-title">Lien (optionnel)</div>' +
          '<div class="row wrap">' +
            '<div class="field grow"><input class="bando-url" type="url" value="' + escapeHtml(b.url || '') + '" placeholder="https://..."></div>' +
          '</div>' +
        '</div>';
    const deleteSection = isCollapsed
      ? ''
      : '<div class="bando-section bando-delete-section">' +
          '<button class="btn bando-remove bando-remove-danger" type="button">Supprimer</button>' +
        '</div>';

    return '<div class="bando-item" data-index="' + index + '">' +
      '<div class="bando-head">' +
        '<div class="bando-head-main">' +
          '<div class="field bando-name-field">' +
            '<input class="bando-name" type="text" value="' + bentoName + '" placeholder="Nom du bento">' +
          '</div>' +
          '<div class="field bando-head-size">' +
            '<select class="bando-size bando-size-compact">' +
              sizeOption(b.size, '1x1') +
              sizeOption(b.size, '1x2') +
              sizeOption(b.size, '1x3') +
              sizeOption(b.size, '1x4') +
              sizeOption(b.size, '2x1') +
              sizeOption(b.size, '2x2') +
              sizeOption(b.size, '2x3') +
              sizeOption(b.size, '2x4') +
              sizeOption(b.size, '3x1') +
              sizeOption(b.size, '3x2') +
              sizeOption(b.size, '3x3') +
              sizeOption(b.size, '3x4') +
              sizeOption(b.size, '4x1') +
              sizeOption(b.size, '4x2') +
              sizeOption(b.size, '4x3') +
              sizeOption(b.size, '4x4') +
            '</select>' +
          '</div>' +
          '<button class="btn bando-icon-btn bando-toggle bando-toggle-main" type="button" title="' + (isCollapsed ? 'Ouvrir' : 'Reduire') + '">' + (isCollapsed ? '&#9656;' : '&#9662;') + '</button>' +
        '</div>' +
      '</div>' +
      '<div class="bando-move-row">' +
        '<button class="btn bando-move-up" type="button" title="Monter">Monter</button>' +
        '<button class="btn bando-move-down" type="button" title="Descendre">Descendre</button>' +
      '</div>' +
      body +
      deleteSection +
    '</div>';
  }

  function renderBandoEditor(){
    let html = '<div class="bando-insert-row"><button class="btn bando-insert-between" type="button" data-insert-index="0">+ Ajouter ici</button></div>';
    state.bentos.forEach(function(b, i){
      html += bentoEditorRow(i, b);
      html += '<div class="bando-insert-row"><button class="btn bando-insert-between" type="button" data-insert-index="' + (i + 1) + '">+ Ajouter ici</button></div>';
    });
    fields.bandoList.innerHTML = html;
  }

  function syncFieldsFromState(){
    const raw = String(state.style.theme || 'clean');
    state.style.theme = (raw === 'auto' || THEMES[raw]) ? raw : 'clean';
    fields.theme.value = state.style.theme;
  }

  function exportStateAsJson(customBentos){
    const bentos = Array.isArray(customBentos) ? customBentos : state.bentos;
    return JSON.stringify({
      style: Object.assign({}, state.style),
      bentos: bentos
    }, null, 2);
  }

  function importStateFromJson(raw){
    const parsed = JSON.parse(raw);
    if(!parsed || typeof parsed !== 'object') throw new Error('JSON invalide');

    Object.assign(state.style, parsed.style || {});

    const sourceBentos = Array.isArray(parsed.bentos)
      ? parsed.bentos
      : (Array.isArray(parsed.bandos) ? parsed.bandos : []);

    if(!sourceBentos.length) {
      throw new Error('bentos doit etre une liste non vide');
    }

    state.bentos = sourceBentos.map(function(item){
      return normalizeBento(item, parsed.style || {});
    });

    refreshImageTextColors();
  }

  function handleBandoFieldUpdate(event){
    const row = event.target.closest('.bando-item');
    if(!row) return;
    const index = Number(row.getAttribute('data-index'));
    const item = state.bentos[index];
    if(!item) return;

    if(event.target.classList.contains('bando-bg-file')) {
      const file = event.target.files && event.target.files[0];
      if(!file) return;
      const nameSpan = row.querySelector('.bando-img-name');
      if(nameSpan) nameSpan.textContent = file.name;
      const reader = new FileReader();
      reader.onload = function(loadEvent){
        item.bgValue = String(loadEvent.target && loadEvent.target.result || '');
        item.textColor = '#ffffff';
        renderPreview();
        analyzeImageLuminance(item.bgValue, function(l){
          item.textColor = contrastTextColorFromLuminance(l);
          renderPreview();
        });
      };
      reader.readAsDataURL(file);
      return;
    }

    if(event.target.classList.contains('bando-text')) item.text = event.target.value;
    if(event.target.classList.contains('bando-name')) item.name = event.target.value;
    if(event.target.classList.contains('bando-url')) item.url = event.target.value;
    if(event.target.classList.contains('bando-font-family')) {
      item.fontFamily = FONT_FAMILY_OPTIONS.indexOf(event.target.value) >= 0 ? event.target.value : DEFAULT_BENTO_FONT_FAMILY;
    }
    if(event.target.classList.contains('bando-font-size')) {
      const n = Number(event.target.value);
      item.fontSize = Number.isFinite(n) ? Math.max(12, Math.min(32, n)) : DEFAULT_BENTO_FONT_SIZE;
      event.target.value = String(item.fontSize);
    }
    if(event.target.classList.contains('bando-bg-value')) {
      item.bgValue = event.target.value;
      item.textColor = textColorForBackgroundColor(item.bgValue, '#ffffff');
    }
    if(event.target.classList.contains('bando-pixel-mode')) {
      item.pixelMode = event.target.value === 'pixel' ? 'pixel' : 'normal';
    }
    if(event.target.classList.contains('bando-size')) item.size = SIZE_MAP[event.target.value] ? event.target.value : '2x1';
    if(event.target.classList.contains('bando-bg-type')) {
      item.bgType = event.target.value === 'image' ? 'image' : 'color';
      if(item.bgType === 'color' && item.bgValue.indexOf('data:image') === 0) item.bgValue = '';
      if(item.bgType === 'color') item.textColor = textColorForBackgroundColor(item.bgValue, '#ffffff');
      if(item.bgType === 'image' && item.bgValue.indexOf('data:image') !== 0) item.bgValue = '';
      renderBandoEditor();
    }
    if(event.target.classList.contains('bando-text-pos')) item.textPos = TEXT_POS[event.target.value] ? event.target.value : 'middle';

    renderPreview();
  }

  function bindMainInputs(){
    fields.theme.addEventListener('change', function(){
      const value = String(this.value || 'clean');
      state.style.theme = (value === 'auto' || THEMES[value]) ? value : 'clean';
      renderPreview();
    });

    fields.bandoList.addEventListener('input', handleBandoFieldUpdate);
    fields.bandoList.addEventListener('change', handleBandoFieldUpdate);

    fields.bandoList.addEventListener('click', function(event){
      if(event.target.classList.contains('bando-bg-btn')){
        const row = event.target.closest('.bando-item');
        if(!row) return;
        const fileInput = row.querySelector('.bando-bg-file');
        if(fileInput) fileInput.click();
        return;
      }
      if(event.target.classList.contains('bando-toggle')){
        const row = event.target.closest('.bando-item');
        if(!row) return;
        const index = Number(row.getAttribute('data-index'));
        const item = state.bentos[index];
        if(!item) return;
        item.collapsed = !item.collapsed;
        renderBandoEditor();
        return;
      }
      if(event.target.classList.contains('bando-move-up') || event.target.classList.contains('bando-move-down')){
        const row = event.target.closest('.bando-item');
        if(!row) return;
        const index = Number(row.getAttribute('data-index'));
        const delta = event.target.classList.contains('bando-move-up') ? -1 : 1;
        const target = index + delta;
        if(target < 0 || target >= state.bentos.length) return;
        const current = state.bentos[index];
        state.bentos[index] = state.bentos[target];
        state.bentos[target] = current;
        renderBandoEditor();
        renderPreview();
        return;
      }
      if(event.target.classList.contains('bando-insert-between')){
        const index = Number(event.target.getAttribute('data-insert-index'));
        if(!Number.isFinite(index)) return;
        state.bentos.splice(index, 0, createDefaultBento('Bento ' + (state.bentos.length + 1)));
        renderBandoEditor();
        renderPreview();
        return;
      }
      if(!event.target.classList.contains('bando-remove')) return;
      const row = event.target.closest('.bando-item');
      if(!row) return;
      const index = Number(row.getAttribute('data-index'));
      state.bentos.splice(index, 1);
      if(state.bentos.length === 0){
        state.bentos.push(createDefaultBento('Bento 1'));
      }
      renderBandoEditor();
      renderPreview();
    });

    document.getElementById('export-json').addEventListener('click', function(){
      exportBandoPackage().catch(function(err){
        alert('Export impossible: ' + (err && err.message ? err.message : 'erreur inconnue'));
      });
    });

    document.getElementById('import-json').addEventListener('click', function(){
      if(!fields.importFile) return;
      fields.importFile.value = '';
      fields.importFile.click();
    });

    if(fields.importFile){
      fields.importFile.addEventListener('change', function(){
        const file = this.files && this.files[0];
        if(!file) return;

        const name = String(file.name || '').toLowerCase();
        if(/\.zip$/i.test(name)){
          importStateFromZipFile(file).catch(function(err){
            alert('Import impossible: ' + (err && err.message ? err.message : 'zip invalide'));
          });
          return;
        }

        alert('Import impossible: seul Bento.zip est accepte.');
      });
    }

  }

  function loadFromUrlIfPresent(){
    const params = new URLSearchParams(window.location.search);
    const cfg = params.get('cfg');
    if(!cfg) return;
    try {
      const b64 = cfg.replace(/\s+/g, '');
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for(let i = 0; i < bin.length; i += 1){
        bytes[i] = bin.charCodeAt(i);
      }
      const raw = new TextDecoder('utf-8').decode(bytes);
      importStateFromJson(raw);
    } catch (_err) {}
  }

  function init(){
    loadFromUrlIfPresent();
    syncFieldsFromState();
    bindMainInputs();
    renderBandoEditor();
    renderPreview();

    if(window.matchMedia){
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      const onThemeChange = function(){
        if(state.style.theme === 'auto') renderPreview();
      };
      if(mq.addEventListener) mq.addEventListener('change', onThemeChange);
      else if(mq.addListener) mq.addListener(onThemeChange);
    }

    window.addEventListener('resize', updatePreviewCellSize);
    if(window.ResizeObserver){
      const ro = new ResizeObserver(updatePreviewCellSize);
      ro.observe(fields.preview);
    }
  }

  init();
})();
