import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const root = new URL('../dist/', import.meta.url);
const descriptions = JSON.parse(fs.readFileSync(new URL('jutsu-descriptions-pt.json', import.meta.url), 'utf8'));
const [talentFile, catalogFile] = process.argv.slice(2);
const read = async (file, endpoint) => {
  if (file) return JSON.parse(fs.readFileSync(file, 'utf8'));
  const response = await fetch(new URL(endpoint, 'https://nin-guide.com/'));
  if (!response.ok) throw new Error(`Nin Guide retornou ${response.status} em ${endpoint}`);
  return response.json();
};
const [source, catalog] = await Promise.all([
  read(talentFile, '/api/talents'),
  read(catalogFile, '/build-catalog.json')
]);
if (source.paths?.length !== 8 || source.clans?.length !== 15 || !catalog.entries?.length) {
  throw new Error('Catálogo do Nin Guide incompleto ou em formato inesperado');
}
const legacy = { window: {} };
vm.runInNewContext(fs.readFileSync(new URL('weapons.js', root), 'utf8'), legacy);

const enums = source.enums;
const effects = enums['Common.Talents.TalentEffect'];
const conditions = enums['Common.Talents.TalentCondition'];
const sizes = ['Minor', 'Major', 'Grand', 'Capstone', 'Apex'];
const villages = [null, 'Leaf', 'Sand', 'Mist'];
const mastery = { medical: 'Medical', weapon: 'Weapon Master', taijutsu: 'Taijutsu', fire: 'Fire', wind: 'Wind', lightning: 'Lightning', earth: 'Earth', water: 'Water', utility: 'Utility' };
const statKeys = { Strength: 'str', Fortitude: 'for', Intellect: 'int', Agility: 'agi', Chakra: 'cha' };
const catalogIcons = new Map();
const talentIcons = new Map();
const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const isPng = data => data.subarray(0, 8).equals(pngSignature);
const catalogIcon = entry => {
  if (!/^assets\/[a-zA-Z0-9_.-]+\.png$/.test(entry.icon || '')) return '';
  const target = `assets/jutsus/${path.posix.basename(entry.icon)}`;
  catalogIcons.set(target, entry.icon);
  return target;
};
const talentIcon = spell => {
  const data = source.spellIcons?.[spell.icon];
  if (!data?.startsWith('data:image/png;base64,')) return '';
  const target = `assets/jutsus/talent-${spell.icon}.png`;
  talentIcons.set(target, Buffer.from(data.slice('data:image/png;base64,'.length), 'base64'));
  return target;
};
const format = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });
const formatBonus = (value, suffix) => `${value > 0 ? '+' : ''}${format.format(value)}${suffix}`;
const toBonus = ({ Effect, Value, Condition }) => {
  const info = source.effectInfo[Effect];
  const percent = info.Unit === 0;
  return { effect: effects[Effect], effectId: Effect, label: info.Label, value: Value,
    unit: percent ? 'Percent' : 'Flat', display: formatBonus(Value / 100, percent ? '%' : ''),
    condition: conditions[Condition], conditionText: '' };
};
const toNode = (node) => {
  const { Id: id, PathId: pathId, Name: name, Cost: cost, Level: level, X: x, Y: y,
    Parents: parents, PathPointsNeeded: pathPointsNeeded, IsRoot: isRoot, IsShape: isShape,
    Choice: choice, Optional: optional, Icon: icon, Size, Wait, Jutsu, Ability: ability } = node;
  const spell = Jutsu && source.runtimeJutsu[`${Jutsu.Family}:${Jutsu.Rank}`];
  const projectile = spell?.type === 4 ? spell.Projectile?.damage : null;
  const direct = [0, 6].includes(spell?.type) ? spell.Vital : 0;
  const rawDamage = projectile ?? direct;
  const documentedDamage = {
    1581: { baseDamage: 20, scaling: .25, attributes: ['int'] },
    1571: { baseDamage: 40, scaling: .5, attributes: ['str', 'int', 'agi'], sumAttributes: true }
  };
  const documentedHealing = {
    'ketsueki.j1:1': [{ percent: 8, self: false }],
    'ketsueki.j1:2': [{ percent: 10, self: false }],
    'ketsueki.secret:1': [{ percent: 4, self: true }],
    'ketsueki.secret:2': [{ percent: 4, self: true }, { percent: 2, self: false }]
  };
  const gift = spell && {
    name: Jutsu.Name, rank: Jutsu.Rank, family: Jutsu.Family, active: Wait === 5, icon: talentIcon(spell), chakra: spell.MPCost, cooldown: spell.CDTime,
    description: descriptions.talent[`${Jutsu.Family}:${Jutsu.Rank}`] || '',
    cast: spell.CastTime, duration: spell.Duration, interval: spell.Interval,
    baseDamage: rawDamage > 1 && /damage/i.test(spell.description) && spell.id !== 1532 ? rawDamage : null,
    scaling: Math.abs(spell.StatScalePercent || 0) / 100,
    attributes: Object.keys(statKeys).filter((_, i) => spell.ScalingStat?.[i + 1]).map(key => statKeys[key]),
    ...documentedDamage[spell.id],
    ...(Jutsu.Family === 'genius.cb.f9.sand' && { baseDamage: 30, scaling: .4, attributes: ['str'] }),
    healing: documentedHealing[`${Jutsu.Family}:${Jutsu.Rank}`] || []
  };
  return { id, pathId, name, cost, level, x, y, parents, pathPointsNeeded, isRoot, isShape, choice, optional, icon,
    ability, size: sizes[Size], wait: Wait === 5 ? 'Jutsu' : Wait === 0 ? 'None' : 'Pending',
    bonuses: node.Bonuses.map(toBonus), ...(gift && { gift }) };
};
const byId = new Map(source.variants.filter(n => !n.Clan && !n.Village && !n.IsGenius).map(node => [node.Id, node]));
const paths = source.paths.map(path => ({
  id: path.Id, name: path.Name, unlockLevel: path.UnlockLevel, icon: path.Icon,
  talents: source.talents.filter(n => n.PathId === path.Id).map(n => toNode(byId.get(n.Id) || n))
}));
const clanVariants = Object.fromEntries(source.clans.map(clan => [
  clan.Name, Object.fromEntries(source.variants.filter(n => n.Clan === clan.Clan).map(n => [n.Id, toNode(n)]))
]));
const villageVariants = Object.fromEntries(villages.slice(1).map((village, i) => [
  village, Object.fromEntries(source.variants.filter(n => !n.Clan && !n.IsGenius && n.Village === i + 1).map(n => [n.Id, toNode(n)]))
]));

const geniusVariants = source.variants.filter(n => n.IsGenius).map(n => ({
  ...toNode(n), village: villages[n.Village], exclusiveJutsu: n.IsGeniusJutsu
}));
const jutsus = {};
for (const entry of catalog.entries) {
  const group = mastery[entry.masteryId];
  const rank = entry.jutsuClient?.levels?.at(-1);
  if (!group || entry.jutsuClient?.legacy) continue;
  if (!rank) {
    if (entry.isSummoning) (jutsus[group] ||= []).push({
      id: entry.id, name: entry.names.en, ptName: entry.names.pt, icon: catalogIcon(entry), kind: 'utility',
      description: descriptions.catalog[entry.id] || '',
      levelReq: entry.level || 1, requirements: [], attributes: [], baseDamage: 0, scaling: 0
    });
    continue;
  }
  const name = ({ 'Treat Wounds Technique': 'Treat Wounds', 'Cell Regeneration Activation': 'Cell Regeneration', 'Mystical Palm Technique': 'Mystical Palm' })[entry.names.en] || entry.names.en;
  const kind = name === 'Chakra Transfer' ? 'chakra' : name === 'Mystical Palm' ? 'revive'
    : rank.buffType === 1 && rank.baseValueKind === 'periodic' || rank.baseValue < 0 ? 'heal'
      : rank.effectType === 1 ? 'drain' : rank.baseValue > 0 && (rank.baseValueKind !== 'periodic' || rank.buffType === 3) ? 'damage' : 'utility';
  const requirements = rank.attributeRequirements.map(({ stat, value }) => ({ stat: statKeys[stat], value })).filter(req => req.stat);
  const attributes = rank.attributes.map(stat => statKeys[stat]).filter(Boolean);
  (jutsus[group] ||= []).push({
    id: entry.id, name, ptName: entry.names.pt, icon: catalogIcon(entry), kind, levelReq: rank.levelRequirement || entry.level || 1,
    description: descriptions.catalog[entry.id] || '',
    requirements, attributes, baseDamage: Math.abs(rank.baseValue || 0), scaling: Math.abs(rank.scalePercent || 0) / 100,
    chakra: rank.chakraCost, cooldown: rank.cooldownSeconds, cast: rank.castSeconds, interval: rank.intervalSeconds,
    duration: rank.durationSeconds, rangeTiles: rank.projectileRangeTiles,
    periodic: kind === 'heal' && (rank.baseValueKind === 'periodic' || name === 'Mending Seal Technique'),
    selfEligible: name === 'Cell Regeneration'
  });
}

const ringBonus = (bonus) => ({ stat: statKeys[bonus.stat], value: Number.parseFloat(bonus.value), percent: String(bonus.value).includes('%') });
const tools = catalog.entries.filter(e => e.toolCombat).map(e => ({
  id: e.id, name: e.names.en, ptName: e.names.pt, level: e.level || 1,
  base: e.toolCombat.baseValue, attributes: e.toolCombat.attributes.map(stat => statKeys[stat]).filter(Boolean),
  scaling: e.toolCombat.scalePercent / 100
}));
const rings = catalog.entries.filter(e => e.subtype === 'ring').map(entry => ({
  id: entry.id, name: entry.names.pt || entry.names.en, level: entry.level,
  variants: (entry.equipmentVariants?.length ? entry.equipmentVariants : [{ variantId: 'base', rarityNamePt: 'Padrão', equipmentBonuses: entry.equipmentBonuses }])
    .map(v => ({ id: v.variantId, name: v.rarityNamePt || v.rarityName, level: v.level, bonuses: (v.equipmentBonuses || []).map(ringBonus).filter(b => b.stat && Number.isFinite(b.value)) }))
}));

const legacyNames = new Map(legacy.window.NIN_WEAPONS.map(w => [w.name, w]));
const aliases = { 'Poison Kunai Dagger': 'Poison-laced Kunai Dagger', 'Mizukane Staff': 'Mizukane', 'Sukarabe Omo Fan': 'Sukarabe Omo' };
const weaponGroups = { 0: 'Fist', 4: 'Sword', 5: 'Fan', 6: 'Blunt', 7: 'Fist', 8: 'Pipe' };
const weapons = catalog.entries.filter(e => e.subtype === 'weapons' && e.weaponCombat).map(entry => {
  const { attackContext: attack = {}, ...review } = entry.weaponCombat;
  const fallback = legacyNames.get(entry.names.en) || legacyNames.get(aliases[entry.names.en]);
  const name = fallback?.name || entry.names.en;
  const group = fallback?.group || weaponGroups[attack.weaponType] || 'Blunt';
  const facts = Object.fromEntries(entry.facts || []);
  const requirements = { Level: entry.level || 1 };
  for (const line of (entry.facts || []).filter(([label]) => /request|required|requirements?/i.test(label)).map(([, value]) => value)) {
    for (const [, amount, stat] of line.matchAll(/(\d+)\s+(Strength|Fortitude|Intellect|Agility|Chakra)/gi)) {
      const key = Object.keys(statKeys).find(k => k.toLowerCase() === stat.toLowerCase());
      requirements[key] = Number(amount);
    }
  }
  const buffs = Object.fromEntries((entry.equipmentBonuses || []).filter(b => statKeys[b.stat]).map(b => [b.stat, b.value]));
  for (const effect of entry.equipmentEffects || []) {
    const label = { lifeSteal: 'Life Steal', chakraSteal: 'Chakra Steal', criticalRate: 'Critical Rate' }[effect.key];
    if (label) buffs[label] = effect.value;
  }
  const attributes = review.attributes?.map(stat => statKeys[stat]).filter(Boolean) || [];
  const projectile = Boolean(attack.attackSpellId && (attack.attackType === 4 || attack.stages?.some(stage => stage.trigger === 'weapon-attack' && stage.spellType === 4)));
  const rankedRequirements = Object.keys(requirements).filter(k => k !== 'Level').sort((a, b) => requirements[b] - requirements[a]);
  const fallbackStat = attack.usesAgilityAttackSpeed || attack.weaponType === 7 ? 'agi' :
    rankedRequirements.map(k => statKeys[k]).find(k => ['str', 'int', 'agi'].includes(k)) || 'str';
  return { name, ptName: entry.names.pt, group, requirements, stats: {
    'Base Damage': Math.abs(review.baseValue ?? attack.itemBaseDamage ?? fallback?.stats['Base Damage'] ?? 0),
    ...(facts.Speed && { 'Attack Speed': facts.Speed }), ...(facts.Rarity && { Rarity: facts.Rarity })
  }, buffs, model: { attributes, scaling: Math.abs(review.scalePercent || 0) / 100,
    fallbackStat, projectile, fan: /fan-normal-hit-level70/.test(review.formulaStatus) } };
});
const names = new Set(weapons.map(w => w.name));
weapons.push(...legacy.window.NIN_WEAPONS.filter(w => !names.has(w.name)));

const treeIconIds = [...new Set(source.variants.map(node => node.Icon).filter(Boolean))];
const localTreeIconIds = [];
for (const id of treeIconIds) {
  const target = new URL(`assets/talents/${id}.png`, root);
  if (!fs.existsSync(target)) {
    const data = source.talentIcons?.[id];
    if (!data?.startsWith('data:image/png;base64,')) continue;
    const bytes = Buffer.from(data.slice('data:image/png;base64,'.length), 'base64');
    if (!isPng(bytes)) throw new Error(`Ícone de árvore inválido: ${id}`);
    fs.writeFileSync(target, bytes);
  }
  localTreeIconIds.push(id);
}
const payload = {
  version: source.provenance.runtimeClientVersion, treeVersion: source.provenance.clientVersion,
  treeRefreshPending: source.provenance.treeRefreshPending, pointsByLevel: source.pointsByLevel,
  paths, clanVariants, villageVariants, geniusVariants, jutsus, rings, weapons, tools, talentIconIds: localTreeIconIds,
  movedClans: Object.keys(source.provenance.clanBranchReview?.clanMap || {}).map(id => source.clans.find(c => c.Clan === Number(id))?.Name).filter(Boolean)
};
fs.mkdirSync(new URL('assets/jutsus/', root), { recursive: true });
for (const [file, data] of talentIcons) {
  if (!isPng(data)) throw new Error(`Ícone de talento inválido: ${file}`);
  fs.writeFileSync(new URL(file, root), data);
}
const downloads = [...catalogIcons];
for (let i = 0; i < downloads.length; i += 10) {
  await Promise.all(downloads.slice(i, i + 10).map(async ([file, sourcePath]) => {
    const target = new URL(file, root);
    if (fs.existsSync(target) && isPng(fs.readFileSync(target))) return;
    const response = await fetch(new URL(sourcePath, 'https://nin-guide.com/'), { signal: AbortSignal.timeout(15000) });
    const data = Buffer.from(await response.arrayBuffer());
    if (!response.ok || !isPng(data)) throw new Error(`Ícone indisponível no Nin Guide: ${sourcePath}`);
    fs.writeFileSync(target, data);
  }));
}
fs.writeFileSync(new URL('nin-guide.js', root), `// Dados locais de https://nin-guide.com/builds?lang=pt. Gerado por tools/import-nin-guide.mjs.\nwindow.NIN_GUIDE = ${JSON.stringify(payload)};\n`);
console.log(`${paths.length} árvores, ${Object.keys(clanVariants).length} clãs, ${Object.values(jutsus).flat().length} jutsus, ${rings.length} anéis e ${weapons.length} armas.`);
