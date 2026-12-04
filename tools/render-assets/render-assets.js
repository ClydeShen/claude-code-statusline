'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const cp = require('child_process');
const { pathToFileURL } = require('url');

const ROOT = path.resolve(__dirname, '..', '..');
const OUT = path.join(ROOT, 'docs', 'assets');
const GALLERY = path.join(OUT, 'gallery');
const FONTS = path.join(__dirname, 'fonts');
const SVG_FLAG = process.argv.indexOf('--svg');
const SVG_DIR = SVG_FLAG === -1 ? '' : path.resolve(process.argv[SVG_FLAG + 1] || '');
if (SVG_FLAG !== -1 && !process.argv[SVG_FLAG + 1]) throw new Error('--svg needs a directory');

function loadRenderer() {
  return require(path.join(ROOT, 'plugins', 'statusline-config', 'runtime', 'statusline.js'));
}
const SL = loadRenderer();

const FIELD_LABEL = { mode: 'Mode', style: 'Style', basis: 'Basis', bar: 'Bar' };
const FIELD_HELP = {
  mode: 'What this module shows.',
  style: 'Characters used: symbol, emoji or plain text.',
  basis: "Show what's left (drains) or what's used (fills).",
  bar: 'Characters the progress bar is drawn with.',
};

async function loadConfigHelpers() {
  process.removeAllListeners('warning');
  require('module').register(
    'data:text/javascript,' +
      encodeURIComponent(
        "export async function resolve(s, c, next) { try { return await next(s, c); } catch (e) { if (e.code === 'ERR_MODULE_NOT_FOUND' && s.startsWith('.')) return next(s + '.ts', c); throw e; } }",
      ),
  );
  const dir = path.join(ROOT, 'plugins', 'statusline-config', 'hooks', 'configurator');
  const model = await import(pathToFileURL(path.join(dir, 'model.ts')).href);
  const samples = await import(pathToFileURL(path.join(dir, 'samples.ts')).href);
  return {
    defaults: model.defaultConfig,
    defOf: model.defOf,
    fieldsOf: model.fieldsOf,
    exampleOf: (m) => samples.exampleOf(m),
    optionOf: (m) => samples.optionOf(m),
    sepOf: (style, separator) => samples.separatorOf({ style, separator }),
    barOf: samples.barOf,
    valueOf: (m, def, field) => m[field],
    FIELD_LABEL,
    FIELD_HELP,
  };
}

const hex2 = (n) =>
  Math.max(0, Math.min(255, Math.round(n)))
    .toString(16)
    .padStart(2, '0');
const toHex = ([r, g, b]) => `#${hex2(r)}${hex2(g)}${hex2(b)}`;
const fromHex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => toHex(fromHex(a).map((c, i) => c * t + fromHex(b)[i] * (1 - t)));

function xterm256(n) {
  if (n < 16) {
    const base = [
      [0, 0, 0],
      [205, 0, 0],
      [0, 205, 0],
      [205, 205, 0],
      [0, 0, 238],
      [205, 0, 205],
      [0, 205, 205],
      [229, 229, 229],
      [127, 127, 127],
      [255, 0, 0],
      [0, 255, 0],
      [255, 255, 0],
      [92, 92, 255],
      [255, 0, 255],
      [0, 255, 255],
      [255, 255, 255],
    ];
    return toHex(base[n]);
  }
  if (n < 232) {
    const L = [0, 95, 135, 175, 215, 255];
    const i = n - 16;
    return toHex([L[Math.floor(i / 36)], L[Math.floor(i / 6) % 6], L[i % 6]]);
  }
  const v = 8 + 10 * (n - 232);
  return toHex([v, v, v]);
}

function lum(h) {
  const [r, g, b] = fromHex(h).map((c) => {
    c /= 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a, b) {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
function ensure(h, bg, min, target) {
  let t = 0;
  let cur = h;
  while (contrast(cur, bg) < min && t < 1) {
    t += 0.01;
    cur = mix(target, h, t);
  }
  return cur;
}

function makeTheme(t) {
  t.dim = (() => {
    let a = 0.5;
    let c = mix(t.term, t.card, a);
    while (contrast(c, t.card) < 4.5 && a < 1) c = mix(t.term, t.card, (a += 0.02));
    return c;
  })();
  const toward = t.dark ? '#ffffff' : '#000000';
  t.adjust = (h) => (contrast(h, t.card) >= 4.5 ? h : ensure(h, t.card, 4.5, toward));
  return t;
}

const DARK = makeTheme({
  dark: true,
  bgBase: '#0F172A',
  bgGlow: '#1E293B',
  card: '#1B2336',
  bar: '#161D2E',
  border: '#334155',
  fg: '#F8FAFC',
  muted: '#94A3B8',
  accent: '#22C55E',
  term: '#E2E8F0',
  shadow: 0.5,
});
const LIGHT = makeTheme({
  dark: false,
  bgBase: '#F1F5F9',
  bgGlow: '#F1F5F9',
  card: '#FFFFFF',
  bar: '#F1F5F9',
  border: '#CBD5E1',
  fg: '#0F172A',
  muted: '#475569',
  accent: '#16A34A',
  term: '#1E293B',
  shadow: 0.12,
});

function parseAnsi(s) {
  s = s.replace(/\x1b\]8;;[^\x1b]*\x1b\\/g, '');
  const segs = [];
  let color = null;
  let bold = false;
  let dim = false;
  const re = /\x1b\[([0-9;]*)m/g;
  let last = 0;
  let m;
  const push = (t) => t && segs.push({ text: t, color, dim, bold });
  while ((m = re.exec(s))) {
    push(s.slice(last, m.index));
    last = re.lastIndex;
    const p = m[1] === '' ? [0] : m[1].split(';').map(Number);
    for (let i = 0; i < p.length; i++) {
      if (p[i] === 0) ((color = null), (bold = false), (dim = false));
      else if (p[i] === 1) bold = true;
      else if (p[i] === 2) dim = true;
      else if (p[i] === 22) ((bold = false), (dim = false));
      else if (p[i] === 39) color = null;
      else if (p[i] === 38 && p[i + 1] === 5) ((color = xterm256(p[i + 2])), (i += 2));
    }
  }
  push(s.slice(last));
  return segs;
}
const seg = (text, o = {}) => ({ text, color: o.color || null, dim: !!o.dim, bold: !!o.bold });
const plainOf = (segs) => segs.map((s) => s.text).join('');
const colsOf = (segs) => SL.displayWidth(plainOf(segs));

const esc = (s) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const MONO = `'JetBrains Mono','Cascadia Mono','SF Mono',Menlo,Consolas,'DejaVu Sans Mono','Segoe UI Emoji','Segoe UI Symbol','Apple Color Emoji','Noto Color Emoji',monospace`;
const FALLBACK = /[\u2800-\u28FF\u25AE\u25AF\u25B0\u25B1]|\p{Extended_Pictographic}/u;
const CW = 0.6;

function textEl(segs, x0, y, fs, theme, extra = '') {
  const cw = fs * CW;
  const runs = [];
  let cur = null;
  let col = 0;
  let prevFb = true;
  for (const s of segs) {
    const fill = s.color ? theme.adjust(s.color) : s.dim ? theme.dim : theme.term;
    const key = `${fill}|${s.bold}`;
    for (const ch of s.text) {
      const w = SL.displayWidth(ch);
      if (w === 0 && cur) {
        cur.text += ch;
        continue;
      }
      const fb = FALLBACK.test(ch);
      const needX = fb || prevFb;
      if (!cur || cur.key !== key || needX) {
        cur = { key, fill, bold: s.bold, x: needX || !cur ? x0 + col * cw : null, text: '' };
        runs.push(cur);
      }
      cur.text += ch;
      col += w;
      prevFb = fb;
    }
  }
  const ts = runs
    .map(
      (r) =>
        `<tspan${r.x === null ? '' : ` x="${+r.x.toFixed(2)}"`} fill="${r.fill}"${r.bold ? ' font-weight="700"' : ''}>${esc(r.text)}</tspan>`,
    )
    .join('');
  return `<text y="${+y.toFixed(2)}" font-size="${fs}" xml:space="preserve"${extra}>${ts}</text>`;
}

let b64cache;
function fontCss(embed, rel) {
  const face = (weight, file) => {
    let src;
    if (embed) {
      b64cache = b64cache || {};
      b64cache[file] = b64cache[file] || fs.readFileSync(path.join(FONTS, file)).toString('base64');
      src = `url(data:font/woff2;base64,${b64cache[file]})`;
    } else src = `url(${rel}/${file})`;
    return `@font-face{font-family:'JetBrains Mono';font-weight:${weight};font-style:normal;src:${src} format('woff2');}`;
  };
  return face(400, 'JetBrainsMono-Regular.woff2') + face(700, 'JetBrainsMono-Bold.woff2');
}

const WORDMARK = fs.readFileSync(path.join(FONTS, 'wordmark.d'), 'utf8').trim();
function markEl(x, y, scale, theme) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
<rect x="0" y="6" width="9" height="20" rx="2" fill="${theme.accent}"/><rect x="13" y="6" width="9" height="20" rx="2" fill="${theme.accent}"/><rect x="27" y="7" width="7" height="18" rx="1.5" fill="none" stroke="${theme.muted}" stroke-width="2"/>
<path transform="translate(48 26) scale(0.026)" d="${WORDMARK}" fill="${theme.fg}"/>
</g>`;
}

const CALLOUT_ROW = 44;
const LFS = 22;
const LFS_IN = 20;

const dotEl = (theme, cx, cy, n) =>
  `<circle cx="${+cx.toFixed(2)}" cy="${+cy.toFixed(2)}" r="13" fill="${theme.accent}"/><text x="${+cx.toFixed(2)}" y="${+(cy + 5.5).toFixed(2)}" font-size="15" font-weight="700" text-anchor="middle" fill="${theme.bgBase}">${n}</text>`;

function windowEl({
  theme,
  x,
  y,
  w,
  title,
  titleCallout,
  items,
  fs,
  LH,
  labelCols = 0,
  callouts = [],
  pad = 40,
  side = 'auto',
}) {
  const cw = fs * CW;
  const barH = 46;
  const textX0 = x + pad + (labelCols ? (labelCols + 2) * cw : 0);

  const res = callouts.map((c) => {
    const it = items[c.line];
    const p = plainOf(it.segs);
    const m =
      typeof c.find === 'string' ? { index: p.indexOf(c.find), 0: c.find } : p.match(c.find);
    if (!m || m.index < 0) throw new Error(`callout not found: ${c.find} in "${p}"`);
    const c0 = SL.displayWidth(p.slice(0, m.index));
    const c1 = c0 + SL.displayWidth(m[0]);
    return { mode: 'below', ...c, c0, c1, cx: textX0 + ((c0 + c1) / 2) * cw };
  });
  items.forEach((it, i) => {
    if (!it.rowLabel) return;
    if (30 + it.rowLabel.length * cw + cw > (labelCols + 2) * cw)
      throw new Error(`row label too long: ${it.rowLabel}`);
    res.push({ mode: 'row', line: i, label: it.rowLabel, cx: 0 });
  });
  const key = (c) => (c.mode === 'below' ? c.cx : c.line * 10000 + c.cx);
  [...res]
    .sort((a, b) => key(a) - key(b))
    .forEach((c, i) => {
      if (c.n === undefined) c.n = i + 1;
    });

  const out = [];
  let yy = y + barH + 16;
  const pos = [];
  items.forEach((it, idx) => {
    if (it.t === 'rule') {
      out.push(
        `<line x1="${x + pad}" y1="${yy + LH * 0.3}" x2="${x + w - pad}" y2="${yy + LH * 0.3}" stroke="${theme.border}"/>`,
      );
      pos.push(yy);
      yy += LH * 0.6;
    } else if (it.t === 'gap') {
      pos.push(yy);
      yy += LH * 0.5;
    } else {
      const base = yy + fs * 0.95 + (LH - fs) / 2;
      pos.push(base);
      if (it.label) out.push(textEl([seg(it.label, { dim: true })], x + pad, base, fs, theme));
      if (it.rowLabel) {
        const c = res.find((r) => r.mode === 'row' && r.line === idx);
        out.push(dotEl(theme, x + pad + 11, base - fs * 0.3, c.n));
        out.push(textEl([seg(it.rowLabel)], x + pad + 30, base, fs, theme));
      }
      if (it.segs && it.segs.length) out.push(textEl(it.segs, textX0, base, fs, theme));
      yy += LH;
    }
  });

  const belows = res.filter((c) => c.mode === 'below');
  const bottom = yy + (belows.length ? 46 : 18);
  const ann = [];
  let annBottom = bottom;
  const hair = `stroke="${theme.accent}" stroke-opacity="0.6" stroke-width="1.5" fill="none"`;
  const underline = (c, base) => {
    const x0 = textX0 + c.c0 * cw;
    const x1 = textX0 + c.c1 * cw;
    return `<rect x="${+(x0 - 1).toFixed(2)}" y="${+(base + 7).toFixed(2)}" width="${+(x1 - x0 + 2).toFixed(2)}" height="3" rx="1.5" fill="${theme.accent}"/>`;
  };

  for (const c of res.filter((r) => r.mode === 'inline')) {
    const base = pos[c.line];
    const x1 = textX0 + colsOf(items[c.line].segs) * cw;
    const cy = base - fs * 0.32;
    const dotCx = x1 + 26;
    const labelEnd = x + w - pad;
    const labelStart = labelEnd - c.label.length * LFS_IN * CW;
    if (labelStart - 16 < dotCx + 40)
      throw new Error(`inline callout label does not fit: ${c.label}`);
    ann.push(underline(c, base));
    ann.push(
      `<path d="M${+(dotCx + 14).toFixed(2)} ${+cy.toFixed(2)}H${+(labelStart - 14).toFixed(2)}" ${hair}/>`,
    );
    ann.push(dotEl(theme, dotCx, cy, c.n));
    ann.push(
      `<text x="${labelEnd}" y="${+(cy + 7).toFixed(2)}" font-size="${LFS_IN}" text-anchor="end" fill="${theme.fg}">${esc(c.label)}</text>`,
    );
  }

  if (belows.length) {
    const cs = [...belows].sort((a, b) => a.cx - b.cx);
    const lw = (c) => c.label.length * LFS * CW;
    const gap = 14;
    const leftFits = cs.every((c) => x + 44 + lw(c) + gap < c.cx - 12);
    const useSide = side === 'auto' ? (leftFits ? 'left' : 'right') : side;
    const order = useSide === 'left' ? cs : [...cs].reverse();
    const rowY0 = bottom + 30;
    order.forEach((c, r) => (c.row = rowY0 + r * CALLOUT_ROW));
    annBottom = rowY0 + (cs.length - 1) * CALLOUT_ROW + 24;
    for (const c of cs) {
      const dotY = pos[c.line] + 7 + 3 + 17;
      let labelX;
      let anchor;
      let dotX;
      let endX;
      if (useSide === 'left') {
        dotX = x + 18;
        labelX = x + 44;
        anchor = 'start';
        endX = labelX + lw(c) + gap;
        if (endX > c.cx - 12) throw new Error(`callout label does not fit: ${c.label}`);
      } else {
        dotX = x + w - 18;
        labelX = x + w - 44;
        anchor = 'end';
        endX = labelX - lw(c) - gap;
        if (endX < c.cx + 12) throw new Error(`callout label does not fit: ${c.label}`);
      }
      ann.push(underline(c, pos[c.line]));
      ann.push(
        `<path d="M${+c.cx.toFixed(2)} ${+(dotY + 13).toFixed(2)}V${c.row}H${+endX.toFixed(2)}" ${hair}/>`,
      );
      ann.push(dotEl(theme, c.cx, dotY, c.n));
      ann.push(dotEl(theme, dotX, c.row, c.n));
      ann.push(
        `<text x="${labelX}" y="${c.row + 7}" font-size="${LFS}" text-anchor="${anchor}" fill="${theme.fg}">${esc(c.label)}</text>`,
      );
    }
  }

  let titleSvg = '';
  if (titleCallout) {
    const tw = 34 + titleCallout.label.length * 16 * CW;
    const sx = x + w / 2 - tw / 2;
    titleSvg = `${dotEl(theme, sx + 13, y + 23, titleCallout.n)}<text x="${+(sx + 34).toFixed(2)}" y="${y + 28}" font-size="16" fill="${theme.fg}">${esc(titleCallout.label)}</text>`;
  } else if (title) {
    titleSvg = `<text x="${x + w / 2}" y="${y + 28}" font-size="15" text-anchor="middle" fill="${theme.muted}">${esc(title)}</text>`;
  }

  const h = bottom - y;
  const svg = `<g>
<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" fill="${theme.card}" stroke="${theme.border}" stroke-width="1.5" filter="url(#shadow)"/>
<path d="M${x} ${y + 14}a14 14 0 0 1 14-14h${w - 28}a14 14 0 0 1 14 14V${y + barH}H${x}z" fill="${theme.bar}"/>
<line x1="${x}" y1="${y + barH}" x2="${x + w}" y2="${y + barH}" stroke="${theme.border}"/>
<circle cx="${x + 26}" cy="${y + 23}" r="7" fill="#FF5F56"/><circle cx="${x + 50}" cy="${y + 23}" r="7" fill="#FFBD2E"/><circle cx="${x + 74}" cy="${y + 23}" r="7" fill="#27C93F"/>
${titleSvg}
${out.join('\n')}
${ann.join('\n')}
</g>`;
  return { svg, bottom, annBottom };
}

function fitFs(items, labelCols, innerW, maxFs) {
  const maxCols = Math.max(...items.map((i) => (i.segs ? colsOf(i.segs) : 0)));
  return Math.min(maxFs, Math.floor(innerW / (CW * (maxCols + (labelCols ? labelCols + 2 : 0)))));
}

function defsEl(theme) {
  return `<defs>
<radialGradient id="bg" cx="50%" cy="38%" r="80%"><stop offset="0" stop-color="${theme.bgGlow}"/><stop offset="1" stop-color="${theme.bgBase}"/></radialGradient>
<radialGradient id="glow"><stop offset="0" stop-color="#22C55E" stop-opacity="0.12"/><stop offset="1" stop-color="#22C55E" stop-opacity="0"/></radialGradient>
<filter id="shadow" x="-10%" y="-20%" width="120%" height="150%"><feDropShadow dx="0" dy="22" stdDeviation="26" flood-color="#000000" flood-opacity="${theme.shadow}"/></filter>
</defs>`;
}

function svgWrap({ W, H, title, desc, body, theme, glowBox, embed, rel }) {
  const glow = glowBox
    ? `<ellipse cx="${glowBox.cx}" cy="${glowBox.cy}" rx="${glowBox.rx}" ry="${glowBox.ry}" fill="url(#glow)"/>`
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="t d" font-family="${MONO}" style="font-variant-ligatures:none;font-feature-settings:&quot;liga&quot; 0,&quot;calt&quot; 0">
<title id="t">${esc(title)}</title>
<desc id="d">${esc(desc)}</desc>
<style>${fontCss(embed, rel)}</style>
${defsEl(theme)}
<rect width="${W}" height="${H}" fill="url(#bg)"/>
${theme.dark ? glow : ''}
${body}
</svg>
`;
}

function studio({
  idx,
  title,
  caption,
  alt,
  items,
  labelCols = 0,
  callouts = [],
  winTitle,
  maxFs = 26,
  twin,
}) {
  const W = 1600;
  const H = 900;
  const wx = 120;
  const ww = 1360;
  const fs = fitFs(items, labelCols, ww - 80, maxFs);
  let LH;
  let T;
  for (const f of [1.7, 1.6, 1.5, 1.4, 1.3, 1.2]) {
    LH = Math.round(fs * f);
    const probe = windowEl({ theme: DARK, x: wx, y: 0, w: ww, items, fs, LH, labelCols, callouts });
    T = 236 + Math.max(0, Math.floor((644 - probe.annBottom) / 2));
    if (T + probe.annBottom <= H - 24) break;
  }
  const win = windowEl({
    theme: DARK,
    x: wx,
    y: T,
    w: ww,
    title: winTitle,
    items,
    fs,
    LH,
    labelCols,
    callouts,
  });
  if (win.annBottom > H - 16)
    throw new Error(`${idx}: content overflows the canvas (${win.annBottom})`);
  const body = galleryHead(idx, title, caption) + win.svg;
  return (embed) =>
    svgWrap({
      W,
      H,
      theme: DARK,
      embed,
      rel: '../../../tools/render-assets/fonts',
      body,
      title: alt,
      desc: twin,
      glowBox: {
        cx: wx + ww / 2,
        cy: T + (win.bottom - T) / 2,
        rx: ww * 0.62,
        ry: (win.bottom - T) * 1.1,
      },
    });
}

function galleryHead(idx, title, caption) {
  return `${markEl(80, 44, 1, DARK)}
<text x="1520" y="68" font-size="22" text-anchor="end" fill="${DARK.muted}">${String(idx).padStart(2, '0')} / 09</text>
<text x="80" y="154" font-size="54" font-weight="700" fill="${DARK.fg}">${esc(title)}</text>
<text x="80" y="200" font-size="24" fill="${DARK.muted}">${esc(caption)}</text>
`;
}

function loadCopy() {
  const p = path.join(__dirname, 'gallery.json');
  if (!fs.existsSync(p)) {
    throw new Error(
      `missing ${path.relative(ROOT, p)}: gallery titles, captions, callout labels and alt text come from it`,
    );
  }
  const j = JSON.parse(fs.readFileSync(p, 'utf8'));
  const byId = Object.fromEntries(j.images.map((i) => [i.id, i]));
  const get = (id) => {
    if (!byId[id]) throw new Error(`gallery.json has no entry "${id}"`);
    return byId[id];
  };
  return { brand: j.brand, get };
}

const NOW = 1_700_000_000_000;
const remFor = (u) => 16.5 + (100 - u) * 0.835;

function sample(dir, o = {}) {
  const v = { used: 46, turn: 98, session: 95, five: 38, week: 12, ...o };
  const read = v.turn * 100;
  return {
    model: { display_name: 'Opus 5.5' },
    effort: { level: 'high' },
    workspace: { current_dir: dir },
    cwd: dir,
    context_window: {
      remaining_percentage: remFor(v.used),
      total_tokens: 1_000_000,
      current_usage: {
        input_tokens: 10000 - read,
        cache_creation_input_tokens: 0,
        cache_read_input_tokens: read,
      },
    },
    prompt_cache: { hit_ratio: v.session / 100 },
    rate_limits: {
      five_hour: { used_percentage: v.five, resets_at: NOW / 1000 + 72 * 60 },
      seven_day: { used_percentage: v.week, resets_at: NOW / 1000 + 3 * 86400 },
    },
  };
}

function line(data, { style = 'symbol', only, set = {} } = {}) {
  const cfg = SL.applyStyle(JSON.parse(JSON.stringify(SL.DEFAULT_CONFIG)), style);
  cfg.links = false;
  if (only)
    cfg.modules = cfg.modules.map((m) => ({
      ...m,
      enabled: only.includes(m.id),
      ...(set[m.id] || {}),
    }));
  return SL.render(data, cfg, { env: {}, now: NOW });
}
const lineSegs = (data, o) => parseAnsi(line(data, o));
const strip = (s) => s.replace(/\x1b\][^\x1b]*\x1b\\|\x1b\[[0-9;]*m/g, '');

function makeRepo(name) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'sl-assets-'));
  const dir = path.join(base, name);
  fs.mkdirSync(dir);
  const run = (a) => cp.execFileSync('git', ['-C', dir, ...a], { stdio: 'ignore' });
  try {
    run(['init', '-q', '-b', 'main']);
  } catch {
    run(['init', '-q']);
    run(['symbolic-ref', 'HEAD', 'refs/heads/main']);
  }
  return { base, dir };
}

const SAMPLE_DIR = 'claude-code-statusline';
const REPO = 'ClydeShen/claude-code-statusline';

const promptLines = () => [
  {
    t: 'text',
    segs: [
      seg(`~/${SAMPLE_DIR}`, { dim: true }),
      seg(' $ ', { color: '#22C55E' }),
      seg('git status'),
    ],
  },
  { t: 'text', segs: [seg('On branch main', { dim: true })] },
  { t: 'text', segs: [seg('nothing to commit, working tree clean', { dim: true })] },
  { t: 'rule' },
];
const status = (segs, label) => ({ t: 'status', segs, label });
const rowStatus = (segs, rowLabel) => ({ t: 'status', segs, rowLabel });
const comment = (s) => ({ t: 'text', segs: [seg(s, { dim: true })] });
const twinOf = (...ls) => ls.map(strip).join('\n');

function galleryDefs(dir, C, COPY) {
  const base = sample(dir);
  const full = lineSegs(base);
  const defs = [];
  const copyOf = (id) => {
    const c = COPY.get(id);
    return { title: c.title, caption: c.caption, alt: c.alt, co: c.callouts };
  };
  const label = (def, k) => def.co[k];

  {
    const pl = promptLines();
    const d = copyOf('01-overview');
    defs.push({
      file: '01-overview',
      idx: 1,
      ...d,
      items: [...pl, status(full)],
      callouts: [
        { line: pl.length, find: /\[[█░]+\] \d+%/, label: label(d, 0) },
        { line: pl.length, find: /◊ \d+% Σ\d+%/, label: label(d, 1) },
        { line: pl.length, find: /▴ \d+% ▾\w+/, label: label(d, 2) },
      ],
      twin: twinOf(line(base)),
    });
  }

  {
    const d = copyOf('02-cache');
    const okC = lineSegs(base, { only: ['cache'] });
    const warnData = sample(dir, { turn: 42 });
    const warnC = lineSegs(warnData, { only: ['cache'] });
    defs.push({
      file: '02-cache',
      idx: 2,
      ...d,
      items: [
        comment('# healthy: the last turn reused almost everything'),
        status(okC),
        { t: 'gap' },
        comment('# warning: the last turn re-read most of the prompt'),
        status(warnC),
      ],
      callouts: [
        { line: 4, find: /\d+%/, label: label(d, 0) },
        { line: 4, find: /Σ\d+%/, label: label(d, 1) },
        { line: 4, find: '!', label: label(d, 2) },
      ],
      twin: twinOf(line(base, { only: ['cache'] }), line(warnData, { only: ['cache'] })),
    });
  }

  {
    const d = copyOf('03-quota');
    const q = (set) => lineSegs(base, { only: ['quota'], set: { quota: set } });
    const q1 = q({ mode: '5h+reset' });
    const q2 = q({ mode: '5h+reset', basis: 'left' });
    const q3 = q({ mode: '5h+7d+reset' });
    defs.push({
      file: '03-quota',
      idx: 3,
      ...d,
      labelCols: 11,
      items: [status(q1, '5h+reset'), status(q2, 'basis left'), status(q3, '5h+7d+reset')],
      callouts: [
        { line: 2, find: /\d+%(?= ▾)/, label: label(d, 0) },
        { line: 2, find: /▾\w+/, label: label(d, 1) },
        { line: 2, find: /7d \d+%/, label: label(d, 2) },
      ],
      twin: twinOf(...[q1, q2, q3].map(plainOf)),
    });
  }

  {
    const d = copyOf('04-context');
    const c = (u) => lineSegs(sample(dir, { used: u }), { only: ['context'] });
    const cs = [c(36), c(70), c(86)];
    defs.push({
      file: '04-context',
      idx: 4,
      ...d,
      labelCols: 19,
      items: [
        rowStatus(cs[0], label(d, 0)),
        { t: 'gap' },
        rowStatus(cs[1], label(d, 1)),
        { t: 'gap' },
        rowStatus(cs[2], label(d, 2)),
      ],
      twin: twinOf(...cs.map(plainOf)),
    });
  }

  {
    const d = copyOf('05-styles');
    const styles = ['symbol', 'emoji', 'text'];
    const sl = styles.map((s) => lineSegs(base, { style: s }));
    defs.push({
      file: '05-styles',
      idx: 5,
      ...d,
      labelCols: 9,
      items: styles.flatMap((s, i) =>
        i ? [{ t: 'gap' }, rowStatus(sl[i], label(d, i))] : [rowStatus(sl[i], label(d, i))],
      ),
      twin: twinOf(...styles.map((s) => line(base, { style: s }))),
    });
  }

  {
    const d = copyOf('06-bars');
    const bars = Object.keys(SL.BAR_CHARSETS);
    const bl = bars.map((b) =>
      lineSegs(sample(dir, { used: 62 }), { only: ['context'], set: { context: { bar: b } } }),
    );
    const at = (n) => bars.indexOf(n);
    defs.push({
      file: '06-bars',
      idx: 6,
      ...d,
      labelCols: 13,
      items: bars.map((b, i) => status(bl[i], b)),
      callouts: [
        { mode: 'inline', line: at('block'), find: /\[[^\]]*\]/, label: label(d, 0) },
        { mode: 'inline', line: at('braille'), find: /\[[^\]]*\]/, label: label(d, 1) },
        { mode: 'inline', line: at('ascii'), find: /\[[^\]]*\]/, label: label(d, 2) },
      ],
      twin: twinOf(...bl.map(plainOf)),
    });
  }

  defs.push(configList(C, copyOf('07-configure')), configDetail(C, copyOf('08-details')));

  defs.push(installDef(dir, copyOf('09-install')));
  return defs;
}

const HELP =
  '↑↓ select  space show/hide  ←→ move  tab mode  enter details  s style  d separator  r reset  esc done';

function configList(C, d0) {
  const d = C.defaults();
  const list = d.modules;
  const at = 0;
  const width = 78;
  const rule = '─'.repeat(width);
  const preview = list
    .filter((m) => m.enabled)
    .map((m) => C.exampleOf(m, d.style))
    .join(C.sepOf(d.style, d.separator));
  const title = 'Status line';
  const tag = `style: ${d.style} · separator: ${d.separator}`;
  const items = [
    {
      t: 'text',
      segs: [
        seg(title, { bold: true }),
        seg(' '.repeat(Math.max(1, width - title.length - tag.length))),
        seg(tag, { dim: true }),
      ],
    },
    { t: 'text', segs: [seg('Preview ', { dim: true }), seg(preview)] },
    { t: 'text', segs: [seg(rule, { dim: true })] },
    ...list.map((m, i) => {
      const def = C.defOf(m.id);
      const dim = !m.enabled;
      return {
        t: 'text',
        segs: [
          seg(`${i === at ? '› ' : '  '}${m.enabled ? '[x]' : '[ ]'} `, { dim }),
          seg((def?.label ?? m.id).padEnd(15), { dim, bold: i === at }),
          seg(` ${C.optionOf(m, d.style).padEnd(22)}`, { dim }),
          seg(C.exampleOf(m, d.style), { dim: true }),
        ],
      };
    }),
    { t: 'text', segs: [seg(rule, { dim: true })] },
    { t: 'text', segs: [seg(C.defOf(list[at].id).description)] },
    { t: 'text', segs: [seg(HELP, { dim: true })] },
    { t: 'text', segs: [seg('Saved ✓', { dim: true })] },
  ];
  const helpIdx = items.length - 2;
  return {
    file: '07-configure',
    idx: 7,
    ...d0,
    items,
    maxFs: 22,
    callouts: [
      { line: helpIdx, find: 'space show/hide', label: d0.co[0] },
      { line: helpIdx, find: '←→ move', label: d0.co[1] },
      { line: helpIdx, find: 'tab mode', label: d0.co[2] },
    ],
    twin: items.map((i) => plainOf(i.segs || [])).join('\n'),
  };
}

function configDetail(C, d0) {
  const d = C.defaults();
  const mod = {
    ...d.modules.find((m) => m.id === 'quota'),
    mode: 'bar',
    basis: 'left',
    bar: 'block',
  };
  const def = C.defOf('quota');
  const fields = C.fieldsOf(def);
  const f = 'basis';
  const rule = '─'.repeat(78);
  const items = [
    { t: 'text', segs: [seg('Status line › ', { bold: true }), seg(def.label, { bold: true })] },
    { t: 'text', segs: [seg('Preview ', { dim: true }), seg(C.exampleOf(mod, d.style))] },
    { t: 'text', segs: [seg(rule, { dim: true })] },
    ...fields.map((name) => ({
      t: 'text',
      segs: [
        seg(name === f ? '› ' : '  '),
        seg(C.FIELD_LABEL[name].padEnd(9), { bold: name === f }),
        seg(`‹ ${C.valueOf(mod, def, name, d.style)} ›`),
        ...(name === 'bar'
          ? [seg(`   ${C.barOf(C.valueOf(mod, def, 'bar', d.style), 36, 'symbol')}`, { dim: true })]
          : []),
      ],
    })),
    { t: 'text', segs: [seg(rule, { dim: true })] },
    { t: 'text', segs: [seg(C.FIELD_HELP[f])] },
    { t: 'text', segs: [seg('↑↓ field  ←→ / tab change  esc back', { dim: true })] },
    { t: 'text', segs: [seg('Saved ✓', { dim: true })] },
  ];
  const row = (name) => 3 + fields.indexOf(name);
  return {
    file: '08-details',
    idx: 8,
    ...d0,
    items,
    maxFs: 24,
    callouts: [
      { mode: 'inline', line: row('basis'), find: /‹ \w+ ›.*$/, label: d0.co[0] },
      { mode: 'inline', line: row('bar'), find: /‹ \w+ ›.*$/, label: d0.co[1] },
      { mode: 'inline', line: row('mode'), find: /‹ \w+ ›.*$/, label: d0.co[2] },
    ],
    twin: items.map((i) => plainOf(i.segs || [])).join('\n'),
  };
}

function installDef(dir, d0) {
  const version = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
  const data = sample(dir, { used: 38 });
  const smoke = lineSegs(data);
  const sh = `curl -fsSL https://raw.githubusercontent.com/${REPO}/master/install.sh | bash`;
  const ps = `irm https://raw.githubusercontent.com/${REPO}/master/install.ps1 | iex`;
  const pane = (prompt, cmd, home) => [
    { t: 'text', segs: [seg(prompt, { color: '#22C55E' }), seg(cmd)] },
    { t: 'text', segs: [seg(`installed v${version} to ${home}`, { dim: true })] },
    { t: 'text', segs: [seg('smoke test: ', { dim: true }), ...smoke] },
  ];
  return {
    file: '09-install',
    idx: 9,
    ...d0,
    panes: [
      {
        titleCallout: { n: 1, label: d0.co[0] },
        items: pane('$ ', sh, '/home/you/.claude/statusline'),
      },
      {
        titleCallout: { n: 2, label: d0.co[1] },
        items: pane('PS> ', ps, 'C:\\Users\\you\\.claude\\statusline'),
        callouts: [{ line: 2, find: /\[Opus.*/, label: d0.co[2], n: 3 }],
      },
    ],
    twin: `${sh}\n${ps}\n${strip(line(data))}`,
  };
}

function studioPanes(def) {
  const W = 1600;
  const H = 900;
  const wx = 120;
  const ww = 1360;
  const all = def.panes.flatMap((p) => p.items);
  const fs = fitFs(all, 0, ww - 80, 20);
  const LH = Math.round(fs * 1.6);
  const mk = (p, y) =>
    windowEl({
      theme: DARK,
      x: wx,
      y,
      w: ww,
      titleCallout: p.titleCallout,
      items: p.items,
      fs,
      LH,
      callouts: p.callouts || [],
    });
  const probe = def.panes.map((p) => mk(p, 0));
  const total =
    probe.slice(0, -1).reduce((s, p) => s + p.bottom + 40, 0) + probe[probe.length - 1].annBottom;
  let y = 236 + Math.max(0, Math.floor((644 - total) / 2));
  const wins = [];
  for (const p of def.panes) {
    const w = mk(p, y);
    wins.push(w);
    y = w.bottom + 40;
  }
  const last = wins[wins.length - 1];
  if (last.annBottom > H - 16) throw new Error('09 overflows');
  const body = galleryHead(def.idx, def.title, def.caption) + wins.map((w) => w.svg).join('\n');
  return (embed) =>
    svgWrap({
      W,
      H,
      theme: DARK,
      embed,
      rel: '../../../tools/render-assets/fonts',
      body,
      title: def.alt,
      desc: def.twin,
      glowBox: {
        cx: wx + ww / 2,
        cy: (236 + last.bottom) / 2,
        rx: ww * 0.62,
        ry: (last.bottom - 236) * 0.8,
      },
    });
}

function heroSvg(dir, theme, alt) {
  const styles = ['symbol', 'emoji', 'text'];
  const ls = styles.map((s) => lineSegs(sample(dir), { style: s }));
  const items = styles.flatMap((s, i) =>
    i ? [{ t: 'gap' }, status(ls[i], s)] : [status(ls[i], s)],
  );
  const W = 1280;
  const wx = 40;
  const ww = W - 80;
  const fs = fitFs(items, 6, ww - 80, 20);
  const LH = Math.round(fs * 1.7);
  const w = windowEl({ theme, x: wx, y: 40, w: ww, items, fs, LH, labelCols: 6 });
  const H = w.bottom + 44;
  const twin = styles.map((s) => `${s}: ${strip(line(sample(dir), { style: s }))}`).join('\n');
  return svgWrap({
    W,
    H,
    theme,
    embed: true,
    title: alt,
    desc: twin,
    body: w.svg,
    glowBox: { cx: W / 2, cy: H / 2, rx: W * 0.55, ry: H * 0.7 },
  });
}

function socialSvg(dir, tagline, alt) {
  const W = 1280;
  const H = 640;
  const items = [
    {
      t: 'text',
      segs: [seg('~/my-app', { dim: true }), seg(' $ ', { color: '#22C55E' }), seg('git status')],
    },
    { t: 'rule' },
    status(lineSegs(sample(dir))),
  ];
  const wx = 48;
  const ww = W - 96;
  const fs = fitFs(items, 0, ww - 60, 30);
  const w = windowEl({
    theme: DARK,
    x: wx,
    y: 340,
    w: ww,
    items,
    fs,
    LH: Math.round(fs * 1.7),
    pad: 30,
  });
  const plain = strip(line(sample(dir)));
  const body = `${markEl(wx, 56, 1.15, DARK)}
<text x="${wx}" y="206" font-size="64" font-weight="700" fill="${DARK.fg}">Claude Code Status Bar</text>
<text x="${wx}" y="262" font-size="28" fill="${DARK.muted}">${esc(tagline)}</text>
${w.svg}`;
  return svgWrap({
    W,
    H,
    theme: DARK,
    embed: true,
    title: alt,
    desc: plain,
    body,
    glowBox: {
      cx: W / 2,
      cy: 340 + (w.bottom - 340) / 2,
      rx: ww * 0.62,
      ry: (w.bottom - 340) * 1.1,
    },
  });
}

function findBrowser() {
  return [
    process.env.CHROME_BIN,
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ]
    .filter(Boolean)
    .find((p) => fs.existsSync(p));
}

function pngSize(file) {
  const b = fs.readFileSync(file);
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
}

function toPng(exe, svgText, W, H, scale, outPng, tmp) {
  const src = path.join(tmp, 'shot.svg');
  fs.writeFileSync(src, svgText);
  const profile = fs.mkdtempSync(path.join(tmp, 'p-'));
  try {
    cp.execFileSync(
      exe,
      [
        '--headless=new',
        '--disable-gpu',
        '--hide-scrollbars',
        '--no-first-run',
        `--force-device-scale-factor=${scale}`,
        `--user-data-dir=${profile}`,
        `--window-size=${W},${H}`,
        '--virtual-time-budget=4000',
        `--screenshot=${outPng}`,
        pathToFileURL(src).href,
      ],
      { stdio: 'ignore', timeout: 90000 },
    );
  } finally {
    fs.rmSync(profile, { recursive: true, force: true });
  }
  const [pw, ph] = pngSize(outPng);
  if (pw !== W * scale || ph !== H * scale) {
    throw new Error(
      `${path.basename(outPng)}: expected ${W * scale}x${H * scale}, got ${pw}x${ph}`,
    );
  }
}

function pngToWebp(exe, pngPath, webpPath, tmp, maxBytes = 250 * 1024) {
  const b64 = fs.readFileSync(pngPath).toString('base64');
  const html = path.join(tmp, 'webp.html');
  fs.writeFileSync(
    html,
    `<!doctype html><body><pre id="o"></pre><script>
const img = new Image();
img.onload = () => {
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  c.getContext('2d').drawImage(img, 0, 0);
  let out = '', q = 0.92;
  for (; q >= 0.4; q -= 0.06) {
    out = c.toDataURL('image/webp', q);
    if (out.length * 0.75 <= ${maxBytes}) break;
  }
  document.getElementById('o').textContent = 'WEBP:' + out;
};
img.src = 'data:image/png;base64,${b64}';
</script></body>`,
  );
  const profile = fs.mkdtempSync(path.join(tmp, 'w-'));
  let dom;
  try {
    dom = cp
      .execFileSync(
        exe,
        [
          '--headless=new',
          '--disable-gpu',
          '--no-first-run',
          `--user-data-dir=${profile}`,
          '--virtual-time-budget=20000',
          '--dump-dom',
          pathToFileURL(html).href,
        ],
        { maxBuffer: 256 * 1024 * 1024, timeout: 120000, stdio: ['ignore', 'pipe', 'ignore'] },
      )
      .toString();
  } finally {
    fs.rmSync(profile, { recursive: true, force: true });
  }
  const m = dom.match(/WEBP:data:image\/webp;base64,([A-Za-z0-9+/=]+)/);
  if (!m) throw new Error(`webp conversion failed for ${path.basename(pngPath)}`);
  fs.writeFileSync(webpPath, Buffer.from(m[1], 'base64'));
}

function wellFormed(file) {
  const s = fs.readFileSync(file, 'utf8').replace(/<\?[\s\S]*?\?>|<!--[\s\S]*?-->/g, '');
  const stack = [];
  const re = /<(\/?)([A-Za-z][\w:-]*)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>/g;
  let m;
  while ((m = re.exec(s))) {
    if (m[4]) continue;
    if (m[1]) {
      if (stack.pop() !== m[2]) return false;
    } else stack.push(m[2]);
  }
  return stack.length === 0 && !/&(?!amp;|lt;|gt;|quot;|apos;|#)/.test(s);
}

async function main() {
  fs.mkdirSync(GALLERY, { recursive: true });
  const C = await loadConfigHelpers();
  const COPY = loadCopy();
  const repo = makeRepo(SAMPLE_DIR);
  const repoShort = makeRepo('my-app');
  const jobs = [];
  try {
    for (const def of galleryDefs(repo.dir, C, COPY)) {
      const build = def.panes ? studioPanes(def) : studio(def);
      jobs.push({ rel: `gallery/${def.file}`, svg: build, W: 1600, H: 900, scale: 2 });
    }
    for (const [t, theme] of [
      ['dark', DARK],
      ['light', LIGHT],
    ]) {
      const s = heroSvg(repo.dir, theme, COPY.get('hero').alt);
      const [, W, H] = s.match(/ width="(\d+)" height="(\d+)"/);
      jobs.push({ rel: `hero-${t}`, svg: () => s, W: +W, H: +H, scale: 2 });
    }
    const social = socialSvg(repoShort.dir, COPY.brand.tagline, COPY.get('social-preview').alt);
    jobs.push({ rel: 'social-preview', svg: () => social, W: 1280, H: 640, scale: 1 });
  } finally {
    fs.rmSync(repo.base, { recursive: true, force: true });
    fs.rmSync(repoShort.base, { recursive: true, force: true });
  }

  const exe = SVG_DIR ? '' : findBrowser();
  if (!SVG_DIR && !exe)
    throw new Error('No headless Edge/Chrome/Chromium found; set CHROME_BIN or use --svg <dir>');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sl-png-'));
  const report = [];
  try {
    for (const j of jobs) {
      if (SVG_DIR) {
        const svgPath = path.join(SVG_DIR, `${j.rel}.svg`);
        fs.mkdirSync(path.dirname(svgPath), { recursive: true });
        fs.writeFileSync(svgPath, j.svg(true));
        report.push([`${j.rel}.svg`, svgPath]);
      } else {
        const pngPath = path.join(OUT, `${j.rel}.png`);
        if (j.rel === 'social-preview') {
          toPng(exe, j.svg(true), j.W, j.H, j.scale, pngPath, tmp);
          report.push([`${j.rel}.png`, pngPath]);
        } else {
          const shot = path.join(tmp, 'shot.png');
          toPng(exe, j.svg(true), j.W, j.H, j.scale, shot, tmp);
          const webp = path.join(OUT, `${j.rel}.webp`);
          pngToWebp(exe, shot, webp, tmp);
          fs.rmSync(pngPath, { force: true });
          report.push([`${j.rel}.webp`, webp, [j.W * j.scale, j.H * j.scale]]);
        }
      }
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  for (const [name, p, wh] of report) {
    const dims = p.endsWith('.png') ? ` ${pngSize(p).join('x')}` : wh ? ` ${wh.join('x')}` : '';
    const ok = p.endsWith('.svg') ? (wellFormed(p) ? 'ok  ' : 'BAD ') : 'ok  ';
    console.log(`${ok}${name} ${fs.statSync(p).size} bytes${dims}`);
  }

  console.log('\nContrast (WCAG)');
  const rows = [
    ['title fg on backdrop glow', DARK.fg, DARK.bgGlow],
    ['caption muted on backdrop glow', DARK.muted, DARK.bgGlow],
    ['caption muted on backdrop base', DARK.muted, DARK.bgBase],
    ['accent on backdrop', DARK.accent, DARK.bgBase],
    ['badge number (bg on accent)', DARK.bgBase, DARK.accent],
    ['terminal fg on card', DARK.term, DARK.card],
    ['terminal dim on card', DARK.dim, DARK.card],
    ['hero-light fg on card', LIGHT.term, LIGHT.card],
    ['hero-light dim on card', LIGHT.dim, LIGHT.card],
  ];
  for (const [n, a, b] of rows) console.log(`${n.padEnd(34)} ${contrast(a, b).toFixed(2)}`);
  console.log(
    '\nStatus-line token colours (raw xterm hex -> used hex, ratio)  dark card | light card',
  );
  for (const [tok, sgr] of Object.entries(SL.COLORS)) {
    if (!/38;5/.test(sgr)) continue;
    const h = xterm256(Number(sgr.split(';').pop()));
    const d = DARK.adjust(h);
    const l = LIGHT.adjust(h);
    console.log(
      `${tok.padEnd(14)} ${h}  ${d} ${contrast(d, DARK.card).toFixed(2)} | ${l} ${contrast(l, LIGHT.card).toFixed(2)}`,
    );
  }
}

main().catch((e) => {
  console.error(e.message || e);
  process.exit(1);
});
