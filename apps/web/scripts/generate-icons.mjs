// Genererer PNG-ikoner (PWA og Apple) ud fra public/icon.svg.
// Kør: node apps/web/scripts/generate-icons.mjs
import { readFile, writeFile } from 'node:fs/promises';
import { Resvg } from '@resvg/resvg-js';

const dir = new URL('../public/', import.meta.url);
const svg = await readFile(new URL('icon.svg', dir), 'utf8');
// Maskable: fuld baggrund uden afrundede hjørner og med ekstra luft (sikker zone 80 %).
const maskable = svg
  .replace('rx="112"', 'rx="0"')
  .replace(/<g fill="#3fb68f">/, '<g transform="translate(51 51) scale(0.8)"><g fill="#3fb68f">')
  .replace('</svg>', '</g></svg>');

const render = (source, size) =>
  new Resvg(source, { fitTo: { mode: 'width', value: size } }).render().asPng();

await writeFile(new URL('icon-192.png', dir), render(svg, 192));
await writeFile(new URL('icon-512.png', dir), render(svg, 512));
await writeFile(
  new URL('apple-touch-icon.png', dir),
  render(svg.replace('rx="112"', 'rx="0"'), 180),
);
await writeFile(new URL('icon-maskable-512.png', dir), render(maskable, 512));
console.log('Ikoner genereret');
