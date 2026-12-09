import fs from 'node:fs/promises';
import assert from 'node:assert/strict';

const source = 'https://nin-trade.pages.dev/';
const response = await fetch(new URL('dados/talentos.json', source));
if (!response.ok) throw new Error(`Catálogo de talentos: HTTP ${response.status}`);
const { icons, paths, clans } = await response.json();
const available = new Set(icons);
const used = new Set();

function resolveIcon(icon, fallback) {
  const resolved = [icon, fallback, 0].find(id => Number.isInteger(id) && available.has(id));
  assert.notEqual(resolved, undefined, 'Ícone padrão não encontrado');
  used.add(resolved);
  return resolved;
}

const groups = {};
const nodes = {};
const variants = Object.fromEntries(clans.map(clan => [clan.name, {}]));
for (const path of paths) {
  groups[path.id] = resolveIcon(path.icon);
  for (const slot of path.places) {
    if (slot.c?.n) nodes[slot.id] = resolveIcon(slot.c.i, path.icon);
    for (const clan of clans) {
      const card = slot.cl?.[clan.id];
      if (card?.n) variants[clan.name][slot.id] = resolveIcon(card.i, path.icon);
    }
  }
}
assert.equal(Object.keys(groups).length, 8);
assert.equal(Object.keys(variants).length, 15);
assert.ok(Object.values(variants).every(nodes => Object.keys(nodes).length === 32));

const destination = new URL('../dist/assets/talents/', import.meta.url);
await fs.mkdir(destination, { recursive: true });
const ids = [...used].sort((a, b) => a - b);
const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
for (let offset = 0; offset < ids.length; offset += 8) {
  await Promise.all(ids.slice(offset, offset + 8).map(async id => {
    const file = `${id}.png`;
    const asset = await fetch(new URL(`assets/game/talents/${file}`, source));
    if (!asset.ok) throw new Error(`${file}: HTTP ${asset.status}`);
    const bytes = Buffer.from(await asset.arrayBuffer());
    assert.ok(bytes.subarray(0, 8).equals(pngSignature), `PNG inválido: ${file}`);
    await fs.writeFile(new URL(file, destination), bytes);
  }));
}
const manifest = { groups, nodes, variants };
await fs.writeFile(new URL('../dist/talent-icons.js', import.meta.url),
  `// Gerado por tools/import-talent-icons.mjs. Fonte: ${source}#/talentos\nwindow.NIN_TALENT_ICONS = ${JSON.stringify(manifest, null, 2)};\n`);
console.log(`${ids.length} ícones locais importados.`);
