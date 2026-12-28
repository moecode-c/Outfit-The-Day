import { createRequire } from 'node:module';
import fs from 'node:fs';
const api = createRequire(new URL('../../api/package.json', import.meta.url));
const pdfkit = createRequire(api.resolve('pdfkit'));
const fontkit = pdfkit('fontkit'); const sharp = api('sharp');
const here = createRequire(import.meta.url);
const font = fontkit.openSync(here.resolve('@expo-google-fonts/playfair-display/500Medium_Italic/PlayfairDisplay_500Medium_Italic.ttf'));
const word = (color, size, box, bg) => {
  const run = font.layout('OTD'); let x = 0, d = '';
  const s = size / font.unitsPerEm; const w = run.advanceWidth * s; const cap = font.capHeight * s;
  for (const [i, g] of run.glyphs.entries()) { d += `<path fill="${color}" transform="translate(${(box - w) / 2 + x * s} ${(box + cap) / 2}) scale(${s} ${-s})" d="${g.path.toSVG()}"/>`; x += run.positions[i].xAdvance; }
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${box}" height="${box}">${bg ? `<rect width="100%" height="100%" fill="${bg}"/>` : ''}${d}</svg>`);
};
const out = new URL('../assets/images/', import.meta.url); fs.mkdirSync(out, { recursive: true });
const save = (n, svg, flat) => { let p = sharp(svg); if (flat) p = p.flatten({ background: '#0a0a0a' }); return p.png().toFile(decodeURIComponent(new URL(n, out).pathname).replace(/^\/(\w:)/, '$1')); };
await Promise.all([save('icon.png', word('#fff', 430, 1024, '#0a0a0a'), true), save('adaptive.png', word('#fff', 280, 1024)), save('splash.png', word('#0a0a0a', 430, 1024)), save('splash-dark.png', word('#fafafa', 430, 1024))]);
