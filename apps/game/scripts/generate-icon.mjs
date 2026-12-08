// Generates the Android launcher icon: urinal on a tiled wall.
// Usage: node scripts/generate-icon.mjs   (needs Edge or Chrome for rasterising)
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import os from 'node:os';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const res = join(root, 'android/app/src/main/res');
const browser = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
].find(existsSync);
if (!browser) throw new Error('No Edge/Chrome found');

// Urinal art reused from the game, without its floor shadow.
const urinalInner = readFileSync(join(root, 'public/assets/urinal.svg'), 'utf8')
  .replace(/<svg[^>]*>|<\/svg>|<!--.*?-->/g, '')
  .replace(/<ellipse cx="84"[^>]*\/>/, '');

const S = 432; // 108dp * 4
const T = 108; // tile size in the 432 canvas
const background = `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}">
<defs><pattern id="t" width="${T}" height="${T}" patternUnits="userSpaceOnUse">
<rect width="${T}" height="${T}" fill="#1d2640"/>
<rect x="5" y="5" width="${T - 10}" height="${T - 10}" rx="12" fill="#35507a"/>
<path d="M13 ${T - 13} L13 22 Q13 13 22 13 L${T - 13} 13" fill="none" stroke="#4a6a98" stroke-width="6" stroke-linecap="round"/>
<path d="M${T - 13} 24 L${T - 13} ${T - 22} Q${T - 13} ${T - 13} ${T - 22} ${T - 13} L24 ${T - 13}" fill="none" stroke="#2b4266" stroke-width="6" stroke-linecap="round"/>
</pattern></defs>
<rect width="${S}" height="${S}" fill="url(#t)" transform="translate(-54 -54) translate(0 0)"/>
<rect width="${S}" height="${S}" fill="url(#t)"/>
</svg>`.replace(/<rect width="432" height="432" fill="url\(#t\)" transform[^>]*\/>\n/, '');

// Urinal 160x280 scaled 0.9 -> 144x252, centred; stays inside the 264px safe circle.
const k = 0.9;
const fx = (S - 160 * k) / 2, fy = (S - 280 * k) / 2 + 4;
const foreground = `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}">
<g transform="translate(${fx} ${fy}) scale(${k})">${urinalInner}</g>
</svg>`;

const tmp = join(os.tmpdir(), 'pisuar-icon');
mkdirSync(tmp, { recursive: true });

function render(svg, size, out, transparent) {
  const f = join(tmp, 'src.html');
  writeFileSync(f, `<!doctype html><style>html,body{margin:0;background:${transparent ? 'transparent' : '#000'}}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
  execFileSync(browser, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
    ...(transparent ? ['--default-background-color=00000000'] : []),
    `--window-size=${size},${size}`, `--screenshot=${out}`, pathToFileURL(f).href,
  ], { stdio: 'ignore', timeout: 30000 });
}

const legacy = [];
const dens = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
for (const [d, m] of Object.entries(dens)) {
  const dir = join(res, `mipmap-${d}`);
  render(foreground, 108 * m, join(dir, 'ic_launcher_foreground.png'), true);
  render(background, 108 * m, join(dir, 'ic_launcher_background.png'), false);
  // legacy icons: full-bleed tiles + urinal, square and round
  const combo = background.replace('</svg>', `${foreground.replace(/<svg[^>]*>/, '')}`);
  legacy.push([combo, 48 * m, join(dir, 'ic_launcher.png'), false]);
  const round = combo.replace('<defs>', `<defs><clipPath id="r"><circle cx="216" cy="216" r="216"/></clipPath>`)
    .replace(/<rect width="432" height="432" fill="url\(#t\)"\/>/, '<rect width="432" height="432" fill="url(#t)" clip-path="url(#r)"/>');
  legacy.push([round, 48 * m, join(dir, 'ic_launcher_round.png'), true]);
}
// Headless browsers refuse tiny windows: render legacy icons at 432 and downscale.
for (const [svg, size, out, transparent] of legacy) {
  const big = join(tmp, 'big.png');
  render(svg, 432, big, transparent);
  execFileSync('python', ['-c', 'import sys;from PIL import Image;Image.open(sys.argv[1]).convert("RGBA").resize((int(sys.argv[2]),)*2,Image.LANCZOS).save(sys.argv[3])', big, String(size), out]);
}
// Play Store / preview master
mkdirSync(join(root, 'icon'), { recursive: true });
render(background.replace('</svg>', foreground.replace(/<svg[^>]*>/, '')), 512, join(root, 'icon/icon-512.png'), false);

writeFileSync(join(res, 'mipmap-anydpi-v26/ic_launcher.xml'),
`<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@mipmap/ic_launcher_background"/>
    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
</adaptive-icon>
`);
writeFileSync(join(res, 'mipmap-anydpi-v26/ic_launcher_round.xml'),
`<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@mipmap/ic_launcher_background"/>
    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
</adaptive-icon>
`);
console.log('done');
