import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const iconsDir = path.join(rootDir, 'public', 'icons');
const svgPath = path.join(iconsDir, 'icon.svg');
const svgContent = fs.readFileSync(svgPath, 'utf8');

// 1. Render transparent circular icons directly from public/icons/icon.svg
const icon512 = new Resvg(svgContent, { fitTo: { mode: 'width', value: 512 } }).render().asPng();
fs.writeFileSync(path.join(iconsDir, 'icon-512.png'), icon512);
console.log(`Generated icon-512.png (512x512, ${icon512.length} bytes)`);

const icon192 = new Resvg(svgContent, { fitTo: { mode: 'width', value: 192 } }).render().asPng();
fs.writeFileSync(path.join(iconsDir, 'icon-192.png'), icon192);
console.log(`Generated icon-192.png (192x192, ${icon192.length} bytes)`);

// 2. Render Light Warm-Ivory padded variants (#faf6f2) with safe-zone inset for maskable & Apple Touch
const b64 = icon512.toString('base64');

function renderLightPadded(filename, canvasSize, logoRatio) {
  const logoSize = Math.round(canvasSize * logoRatio);
  const offset = Math.round((canvasSize - logoSize) / 2);
  const compositeSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${canvasSize} ${canvasSize}" width="${canvasSize}" height="${canvasSize}">
  <rect width="${canvasSize}" height="${canvasSize}" fill="#faf6f2"/>
  <image href="data:image/png;base64,${b64}" x="${offset}" y="${offset}" width="${logoSize}" height="${logoSize}"/>
</svg>`;
  const png = new Resvg(compositeSvg, { fitTo: { mode: 'width', value: canvasSize } }).render().asPng();
  fs.writeFileSync(path.join(iconsDir, filename), png);
  console.log(`Generated ${filename} (${canvasSize}x${canvasSize}, ${png.length} bytes)`);
}

renderLightPadded('icon-maskable-512.png', 512, 0.69);
renderLightPadded('apple-touch-icon.png', 180, 0.71);
