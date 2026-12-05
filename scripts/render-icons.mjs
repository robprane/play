import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const svgPath = path.join(rootDir, 'public', 'icons', 'icon.svg');
const svgContent = fs.readFileSync(svgPath, 'utf8');

const outputs = [
  { file: 'icon-192.png', size: 192 },
  { file: 'icon-512.png', size: 512 },
  { file: 'apple-touch-icon.png', size: 180 },
];

for (const { file, size } of outputs) {
  const resvg = new Resvg(svgContent, {
    fitTo: { mode: 'width', value: size },
  });
  const pngBuffer = resvg.render().asPng();
  const outPath = path.join(rootDir, 'public', 'icons', file);
  fs.writeFileSync(outPath, pngBuffer);
  console.log(`Generated ${outPath} (${size}x${size}, ${pngBuffer.length} bytes)`);
}
