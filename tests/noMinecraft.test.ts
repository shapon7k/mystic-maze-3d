import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** The game bundles no Minecraft (Mojang / Microsoft) texture, item, sound, skin or model, and the code never imports one. */
const root = fileURLToPath(new URL('../', import.meta.url));
const walk = (dir: string, out: string[] = []): string[] => {
  for (const name of readdirSync(dir)) {
    const p = dir + '/' + name;
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
};

describe('no Minecraft assets', () => {
  it('the Minecraft asset folders are gone', () => {
    for (const d of ['assets/minecraft', 'assets/blocks', 'assets/items', 'assets/skins', 'assets/mobs', 'assets/sounds/ambient']) {
      expect(existsSync(root + 'src/' + d), d).toBe(false);
    }
    expect(existsSync(root + 'Docs/assets-pack')).toBe(false);
    expect(existsSync(root + 'src/assets/models/house/models_pack/skin_character')).toBe(false);
  });

  it('no source file imports a Minecraft asset', () => {
    const files = walk(root + 'src').filter((f) => /\.(ts|tsx)$/.test(f) && !f.includes('/assets/'));
    const bad = /from\s+'[^']*assets\/(minecraft|blocks|items|skins|mobs|sounds\/ambient)\/|villager-sound-effect|chest-open-and-close/;
    for (const f of files) expect(readFileSync(f, 'utf8'), f).not.toMatch(bad);
  });

  it('no Minecraft-only names are left in the code (skins, mobs, icons)', () => {
    const files = walk(root + 'src').filter((f) => /\.(ts|tsx)$/.test(f) && !f.includes('/assets/'));
    const bad = /Herobrine|Wandering Trader|\bcreeper\b|vindicator|evoker/i;
    for (const f of files) expect(readFileSync(f, 'utf8'), f).not.toMatch(bad);
  });
});
