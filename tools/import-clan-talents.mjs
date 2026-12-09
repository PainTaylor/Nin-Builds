import fs from 'node:fs';
import assert from 'node:assert/strict';

const [attachmentPath] = process.argv.slice(2);
assert.ok(attachmentPath, 'Informe o HTML de talentos 6.0.6.1 para identificar efeitos e condições.');
const origin = 'https://nin-trade.pages.dev/';
async function readCatalog(file) {
  const response = await fetch(new URL(`dados/${file}`, origin));
  if (!response.ok) throw new Error(`${file}: HTTP ${response.status}`);
  return response.json();
}
const [source, pt] = await Promise.all([readCatalog('talentos.json'), readCatalog('talentos-pt.json')]);
const attachment = fs.readFileSync(attachmentPath, 'utf8');
const readSection = (start, end) => JSON.parse(attachment.split(start)[1].split(end)[0].trim().replace(/;$/, ''));
const { effects, conditions } = readSection('const EFFECTS = ', 'const CLANS = ');
const original = readSection('const TREE = ', 'const EFFECTS = ').paths.find(path => path.id === 'clan');
const previous = new Map(original.talents.map(node => [node.id, node]));
const path = source.paths.find(item => item.id === 'clan');
assert.equal(path.places.length, 32);
assert.equal(source.clans.length, 15);

const tr = value => value ? pt[value] || value : '';
const sizes = ['Minor', 'Major', 'Grand', 'Capstone', 'Apex'];
function parseBonus([id, value, conditionId]) {
  const effect = effects.find(item => item.id === id);
  const condition = conditions.find(item => item.id === conditionId);
  const [label, unit] = source.effects[id];
  assert.ok(effect && condition, `Efeito ou condição desconhecidos: ${id}/${conditionId}`);
  return {
    effect: effect.name,
    label: tr(label),
    unit: unit === 1 ? 'Flat' : 'Percent',
    value,
    display: `${value >= 0 ? '+' : ''}${(value / 100).toLocaleString('pt-BR')}${unit === 1 ? '' : '%'}`,
    condition: condition.name,
    conditionText: tr(condition.text)
  };
}

const slots = path.places.map(place => ({
  id: place.id,
  pathId: path.id,
  x: place.x,
  y: place.y,
  size: sizes[place.s],
  cost: place.co ?? previous.get(place.id)?.cost,
  parents: place.p,
  isRoot: place.p.length === 0,
  pathPointsNeeded: place.pp ?? 0,
  choice: place.ch || '',
  optional: Boolean(place.o),
  wait: place.rt ? 'Retired' : 'None',
  name: ''
}));
assert.ok(slots.every(slot => Number.isInteger(slot.cost) && slot.size));

const variants = Object.fromEntries(source.clans.map(clan => [
  clan.name,
  Object.fromEntries(path.places.map(place => {
    const card = place.cl?.[clan.id];
    assert.ok(card?.n && Number.isInteger(card.l), `${clan.name}: falta ${place.id}`);
    return [place.id, {
      name: tr(card.n),
      text: tr(card.t),
      level: card.l,
      ability: tr(card.a),
      abilityText: tr(card.at),
      bonuses: (card.b || []).map(parseBonus),
      ...(card.j ? { gift: {
        name: tr(card.j.n), family: card.j.f, rank: card.j.r,
        kind: tr(card.j.k), text: tr(card.j.t)
      } } : {})
    }];
  }))
]));

const rows = Object.entries(variants).map(([clan, nodes]) =>
  `    ${JSON.stringify(clan)}: {\n${Object.entries(nodes).map(([id, card]) =>
    `      ${JSON.stringify(id)}: ${JSON.stringify(card)}`).join(',\n')}\n    }`);
fs.writeFileSync(new URL('../dist/clan-talents.js', import.meta.url),
  `// Dados gerados por tools/import-clan-talents.mjs. Fonte: ${origin}#/talentos?c=clan\n` +
  `window.NIN_CLAN_TALENTS = {\n  "unlockLevel": ${path.unlock},\n  "slots": ${JSON.stringify(slots, null, 2)},\n  "variants": {\n${rows.join(',\n')}\n  }\n};\n`);
