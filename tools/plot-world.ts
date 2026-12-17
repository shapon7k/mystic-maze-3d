// Draws the WorldPlan as an SVG so the island can be judged by eye with no game running.
// Run: npx tsx tools/plot-world.ts   ->  Docs/images/world-plot.svg  (later sessions add roads, water and lots here)
import fs from 'fs';
import { DISTRICT_CENTRE, ISLAND, LIGHTHOUSE_ISLET, START, WORLD, ZONE_NAMES, ZONE_RECTS, type Zone } from '../src/world/worldPlan';

const PX = 1; // one metre = 1 px (1600 x 1120)
const X = (x: number) => ((x - WORLD.minX) * PX).toFixed(1);
const Z = (z: number) => ((z - WORLD.minZ) * PX).toFixed(1);
const colour: Partial<Record<Zone, string>> = {
  downtown: '#9aa0b4', industrial: '#a99c8a', port: '#6f8fa8', airport: '#b5b5b5', military: '#7f8f6a', villas: '#c98f8f', hills: '#8fbf6a',
  mountain: '#b9b2a8', beach: '#ecd9a0',
};
const out: string[] = [];
out.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${WORLD.width * PX}" height="${WORLD.depth * PX}" viewBox="0 0 ${WORLD.width * PX} ${WORLD.depth * PX}" font-family="sans-serif">`);
out.push(`<rect width="100%" height="100%" fill="#1d4f7a"/>`);
const poly = (p: readonly [number, number][]) => p.map(([x, z]) => `${X(x)},${Z(z)}`).join(' ');
out.push(`<polygon points="${poly(ISLAND)}" fill="#5f9a4a" stroke="#e8d9a0" stroke-width="3"/>`);
out.push(`<polygon points="${poly(LIGHTHOUSE_ISLET)}" fill="#5f9a4a" stroke="#e8d9a0" stroke-width="3"/>`);
// the 40 m cells every 200 m
for (let x = WORLD.minX; x <= WORLD.maxX; x += 200) out.push(`<line x1="${X(x)}" y1="0" x2="${X(x)}" y2="${WORLD.depth * PX}" stroke="#ffffff" stroke-opacity="0.18"/>`);
for (let z = WORLD.minZ; z <= WORLD.maxZ; z += 200) out.push(`<line x1="0" y1="${Z(z)}" x2="${WORLD.width * PX}" y2="${Z(z)}" stroke="#ffffff" stroke-opacity="0.18"/>`);
for (const { zone, rect } of ZONE_RECTS) {
  out.push(`<rect x="${X(rect[0])}" y="${Z(rect[2])}" width="${(rect[1] - rect[0]) * PX}" height="${(rect[3] - rect[2]) * PX}" fill="${colour[zone] ?? '#fff'}" fill-opacity="0.55" stroke="#222" stroke-opacity="0.6"/>`);
}
for (const zone of Object.keys(DISTRICT_CENTRE) as Zone[]) {
  const [x, z] = DISTRICT_CENTRE[zone];
  out.push(`<circle cx="${X(x)}" cy="${Z(z)}" r="4" fill="#fff" stroke="#000"/>`);
  out.push(`<text x="${X(x)}" y="${(Number(Z(z)) - 8).toFixed(1)}" font-size="16" font-weight="700" text-anchor="middle" fill="#fff" stroke="#000" stroke-width="3" paint-order="stroke">${ZONE_NAMES[zone]}</text>`);
}
out.push(`<circle cx="${X(START.x)}" cy="${Z(START.z)}" r="7" fill="#ff3b30" stroke="#fff" stroke-width="2"/>`);
out.push(`<text x="${X(START.x - 70)}" y="${(Number(Z(START.z)) + 28).toFixed(1)}" font-size="15" text-anchor="middle" fill="#fff" stroke="#000" stroke-width="3" paint-order="stroke">Player Home / start</text>`);
out.push(`<text x="20" y="${WORLD.depth * PX - 16}" font-size="18" fill="#fff">N is up (-z). Grid lines every 200 m. ${WORLD.width} x ${WORLD.depth} m.</text>`);
out.push('</svg>');
fs.mkdirSync('Docs/images', { recursive: true });
fs.writeFileSync('Docs/images/world-plot.svg', out.join('\n'));
console.log('wrote Docs/images/world-plot.svg');
