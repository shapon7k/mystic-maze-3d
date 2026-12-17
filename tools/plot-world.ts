// Draws the WorldPlan as an SVG so the island can be judged by eye with no game running.
// Run: npx tsx tools/plot-world.ts   ->  Docs/images/world-plot.svg  (S3 added the roads; later sessions add water and lots here)
import fs from 'fs';
import { DISTRICT_CENTRE, ISLAND, LIGHTHOUSE_ISLET, ROAD_WIDTH, START, WORLD, ZONE_NAMES, ZONE_RECTS, type RoadClass, type Zone } from '../src/world/worldPlan';
import { buildRoadGraph, edgePolyline, roadLengthByClass } from '../src/world/roadGraph';
import { LAKE_HINT, RIVER_AXIS, RIVER_HALF_WIDTH, ROAD_GATES } from '../src/world/roadLayout';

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
// the river axis and the lake hint (S6 draws the real water; the bridges are drawn where the roads cross the axis)
out.push(`<polyline points="${RIVER_AXIS.map(([x, z]) => `${X(x)},${Z(z)}`).join(' ')}" fill="none" stroke="#3f8fd0" stroke-opacity="0.8" stroke-width="${RIVER_HALF_WIDTH * 2 * PX}" stroke-linejoin="round"/>`);
out.push(`<circle cx="${X(LAKE_HINT.x)}" cy="${Z(LAKE_HINT.z)}" r="${LAKE_HINT.radius * PX}" fill="#3f8fd0" fill-opacity="0.8"/>`);
// roads: wide to narrow so the narrow ones stay visible; bridges get a yellow outline
const roadColour: Record<RoadClass, string> = { highway: '#e0903a', avenue: '#d8d8d8', street: '#f4efe2', service: '#b9b9b9' };
const graph = buildRoadGraph();
for (const cls of ['highway', 'avenue', 'street', 'service'] as RoadClass[]) {
  for (const e of graph.edges.filter((q) => q.cls === cls)) {
    const pts = edgePolyline(e, 4).map(([x, z]) => `${X(x)},${Z(z)}`).join(' ');
    if (e.bridge) out.push(`<polyline points="${pts}" fill="none" stroke="#ffd400" stroke-width="${(ROAD_WIDTH[cls] + 6) * PX}" stroke-linecap="butt"/>`);
    out.push(`<polyline points="${pts}" fill="none" stroke="${roadColour[cls]}" stroke-width="${ROAD_WIDTH[cls] * PX}" stroke-linecap="round" stroke-linejoin="round"/>`);
  }
}
for (const n of graph.nodes) out.push(`<circle cx="${X(n.x)}" cy="${Z(n.z)}" r="2" fill="#333"/>`);
for (const [name, [x, z]] of Object.entries(ROAD_GATES)) out.push(`<rect x="${(Number(X(x)) - 5).toFixed(1)}" y="${(Number(Z(z)) - 5).toFixed(1)}" width="10" height="10" fill="#ff3b30" stroke="#fff"><title>${name} gate</title></rect>`);
const lens = roadLengthByClass();
out.push(`<text x="20" y="28" font-size="16" fill="#fff">Roads: ${graph.nodes.length} nodes, ${graph.edges.length} edges, ${graph.edges.filter((e) => e.bridge).length} bridges (yellow). Highway ${(lens.highway / 1000).toFixed(1)} km, avenue ${(lens.avenue / 1000).toFixed(1)} km, street ${(lens.street / 1000).toFixed(1)} km, service ${(lens.service / 1000).toFixed(1)} km</text>`);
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
