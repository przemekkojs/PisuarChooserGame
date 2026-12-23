// Renders the Play Store feature graphic (1024x500) from game art.
// Usage: node scripts/generate-feature-graphic.mjs   (needs Edge or Chrome, and Python with Pillow)
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import os from 'node:os';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, '../../docs/store/graphics/feature-graphic.png');
const browser = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
].find(existsSync);
if (!browser) throw new Error('No Edge/Chrome found');

const art = (name) => `data:image/svg+xml;base64,${readFileSync(join(root, 'public/assets', name)).toString('base64')}`;
const img = (name, x, y, h) => `<img src="${art(name)}" style="position:absolute;left:${x}px;top:${y}px;height:${h}px">`;

const html = `<!doctype html><meta charset="utf-8"><style>
html,body{margin:0;width:1024px;height:500px;overflow:hidden}
body{background-color:#1d2640;background-image:linear-gradient(#2b4266 6px,transparent 6px),linear-gradient(90deg,#2b4266 6px,transparent 6px);background-size:80px 80px;font-family:Arial,sans-serif}
h1{position:absolute;top:28px;width:100%;margin:0;text-align:center;font-size:92px;color:#fff;-webkit-text-stroke:10px #0b0d12;paint-order:stroke fill}
.floor{position:absolute;bottom:0;width:100%;height:70px;background:#9fb3c8}
</style><div class="floor"></div><h1>Pisuar Chooser</h1>
${img('urinal.svg', 120, 180, 260)}${img('hero.svg', 420, 160, 310)}${img('urinal.svg', 760, 180, 260)}`;

const tmp = join(os.tmpdir(), 'pisuar-feature');
mkdirSync(tmp, { recursive: true });
mkdirSync(dirname(out), { recursive: true });
const page = join(tmp, 'src.html');
writeFileSync(page, html);
// Headless windows lose some height to browser chrome, so render taller and crop.
const big = join(tmp, 'big.png');
execFileSync(browser, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
  '--window-size=1024,700', `--screenshot=${big}`, pathToFileURL(page).href], { stdio: 'ignore', timeout: 30000 });
execFileSync('python', ['-c', 'import sys;from PIL import Image;Image.open(sys.argv[1]).crop((0,0,1024,500)).convert("RGB").save(sys.argv[2])', big, out]);
console.log(out);
