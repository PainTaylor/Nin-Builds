import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const required = ['dist/index.html', 'dist/styles.css', 'dist/app.js', 'dist/data.js', 'dist/talent-icons.js', 'dist/nin-guide.js'];
for (const file of required) {
  if (!fs.existsSync(file)) throw new Error(`Missing ${file}`);
  if (fs.statSync(file).size === 0) throw new Error(`Empty ${file}`);
}
const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync('dist/data.js', 'utf8'), sandbox);
vm.runInNewContext(fs.readFileSync('dist/talent-icons.js', 'utf8'), sandbox);
vm.runInNewContext(fs.readFileSync('dist/nin-guide.js', 'utf8'), sandbox);
const data = sandbox.window.NIN_DATA;
const guide = sandbox.window.NIN_GUIDE;
const clanData = { slots: Object.values(guide.clanVariants.Toitsu), variants: guide.clanVariants };
const icons = sandbox.window.NIN_TALENT_ICONS;
const weapons = guide.weapons;
if (guide.paths.length !== 8) throw new Error('Expected 8 talent paths');
if (guide.paths.reduce((sum, path) => sum + path.talents.length, 0) !== 513) throw new Error('Expected 513 talents');
if (data.clans.catalogClans.length !== 15) throw new Error('Expected 15 clans');
assert.match(fs.readFileSync('dist/index.html', 'utf8'), /talent-icons\.js[\s\S]*app\.js/);
assert.match(fs.readFileSync('dist/index.html', 'utf8'), /nin-guide\.js[\s\S]*app\.js/);
assert.equal(weapons.length, 84);
assert.equal(guide.rings.length, 42);
assert.equal(Object.values(guide.jutsus).flat().length, 138);
assert.equal(guide.tools.length, 9);
const guideNodes = [...guide.paths.flatMap(path => path.talents),
  ...Object.values(guide.clanVariants).flatMap(Object.values),
  ...Object.values(guide.villageVariants).flatMap(Object.values), ...guide.geniusVariants];
const describedJutsus = [
  ...Object.values(guide.jutsus).flat(),
  ...guideNodes.filter(node => node.gift?.active).map(node => node.gift)
];
for (const jutsu of describedJutsus) assert.ok(jutsu.description?.trim(), `Descrição ausente: ${jutsu.name}`);
const jutsuIcons = new Set([
  ...Object.values(guide.jutsus).flat().map(jutsu => jutsu.icon),
  ...guideNodes.filter(node => node.gift?.active).map(node => node.gift.icon)
]);
for (const icon of jutsuIcons) {
  assert.match(icon, /^assets\/jutsus\/[\w.-]+\.png$/);
  assert.ok(fs.readFileSync(`dist/${icon}`).subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])));
}
assert.equal(new Set(weapons.map(weapon => weapon.name)).size, weapons.length);
assert.equal(new Set(weapons.map(weapon => weapon.group)).size, 6);
assert.ok(weapons.every(weapon => Number.isFinite(weapon.stats['Base Damage'])));
for (const id of new Set([...Object.values(icons.groups), ...Object.values(icons.nodes), ...Object.values(icons.variants).flatMap(Object.values)])) {
  assert.ok(fs.readFileSync(`dist/assets/talents/${id}.png`).subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])));
}
assert.equal(guide.treeVersion, '6.0.6.5');
assert.equal(clanData.slots.length, 32);
for (const iconId of guide.talentIconIds) assert.ok(fs.existsSync(`dist/assets/talents/${iconId}.png`));
assert.equal(guide.clanVariants.Toitsu['clan.a7'].gift.name, 'Quicksand');
assert.equal(guide.clanVariants.Toitsu['clan.a8'].gift.name, 'Floating Sand');
for (const name of Object.values(data.villages).flat()) {
  const variants = clanData.variants[name];
  assert.ok(clanData.slots.every(slot => variants[slot.id]?.name && variants[slot.id].level >= 13));
  assert.equal(Object.values(variants).filter(card => card.gift).length, name === 'Toitsu' ? 6 : 5);
}
console.log('Static checks passed: 8 paths, 513 talents, 15 clans.');

function openBuild(level, activePath = 5, savedOptions = {}) {
  const elements = new Map();
  const storage = new Map([['nin.build.forge.current', JSON.stringify({
    level, village: 'Sand', clan: 'Toitsu', masteries: ['Fire'], learned: [], activePath, clanTreeVersion: 3,
    ...savedOptions
  })]]);
  let handleClick;
  const frames = [];
  const document = {
    querySelector(selector) {
      if (!elements.has(selector)) {
        elements.set(selector, {
          value: '', style: { setProperty() {} }, dataset: {}, classList: { toggle() {}, add() {}, remove() {} },
          clientWidth: 800, clientHeight: 600, attributes: {}, handlers: {},
          getBoundingClientRect() { return { left: 0, top: 0, width: 800, height: 600 }; },
          setPointerCapture() {}, setAttribute(name, value) { this.attributes[name] = value; },
          addEventListener(type, handle) { this.handlers[type] = handle; }, focus() {}
        });
      }
      return elements.get(selector);
    },
    querySelectorAll() { return []; },
    addEventListener(type, handle) { if (type === 'click') handleClick = handle; }
  };
  const context = {
    window: { NIN_DATA: structuredClone(data), NIN_TALENT_ICONS: icons, NIN_GUIDE: structuredClone(guide) },
    document, location: { hash: '' }, structuredClone,
    localStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
    clearTimeout() {}, setTimeout() {}, requestAnimationFrame(fn) { frames.push(fn); return frames.length; }
  };
  vm.runInNewContext(fs.readFileSync('dist/app.js', 'utf8'), context);
  const click = (selector, dataset) => handleClick({ target: {
    closest: requested => requested === selector ? { dataset } : null
  } });
  const toolValue = id => elements.get('#toolGrid').innerHTML.match(new RegExp(`id="${id}">([^<]+)`))?.[1];
  return {
    treeEvent: (type, event = {}) => elements.get('#treeScroll').handlers[type](event),
    treeButton: id => elements.get(id).handlers.click(),
    treeView: () => elements.get('#talentTree').attributes.viewBox.split(' ').map(Number),
    flushTree: () => { const pending = frames.splice(0); pending.forEach(fn => fn()); return pending.length; },
    select: talent => click('[data-talent]', { talent }),
    unlock: talent => click('[data-unlock-path]', { unlockPath: talent }),
    village: village => click('[data-village]', { village }),
    clan: clan => click('[data-clan]', { clan }),
    technique: masteryBuff => click('[data-mastery-buff]', { masteryBuff }),
    change: (selector, value) => elements.get(selector).handlers.change({ target: { value } }),
    chooseJutsuSlot: index => elements.get('#jutsuSlots').handlers.click({ target: {
      closest: () => ({ dataset: { jutsuSlot: String(index) } })
    } }),
    chooseJutsu: id => elements.get('#jutsuPicker').handlers.click({ target: {
      closest: () => ({ dataset: { jutsuChoice: id } })
    } }),
    removeJutsu: () => elements.get('#removeJutsuSlot').handlers.click(),
    editRing: (ring, slot, field, value) => elements.get('#ringSlots').handlers.input({ target: { dataset: { ring, slot, field }, value } }),
    typeStat: (statValue, value) => elements.get('#attributeList').handlers.focusout({ target: { dataset: { statValue }, value } }),
    kunai: () => toolValue('kunaiValue'),
    text: selector => elements.get(selector)?.textContent ?? toolValue(selector.slice(1)),
    html: selector => elements.get(selector).innerHTML,
    detail: () => elements.get('#talentDetail').innerHTML,
    mastery: () => elements.get('#jutsuGrid').innerHTML,
    saved: () => JSON.parse(storage.get('nin.build.forge.current'))
  };
}

const build = openBuild(70);
assert.doesNotMatch(build.mastery(), /Liberar tudo/);
build.select('clan.apex');
assert.match(build.detail(), /Requer nível 90/);
build.unlock('clan.apex');
assert.deepEqual(build.saved().learned, []);
build.select('clan.cap');
assert.match(build.detail(), /Liberar tudo/);
build.unlock('clan.cap');
const saved = build.saved();
const clanTalents = clanData.slots;
const learned = new Set();
let spent = 0;
for (const id of saved.learned) {
  const node = clanTalents.find(talent => talent.id === id);
  assert.ok(node.isRoot || node.parents.some(parent => learned.has(parent)));
  assert.ok(spent >= node.pathPointsNeeded);
  learned.add(id);
  spent += node.cost;
}
for (const id of ['clan.a3', 'clan.a6', 'clan.a9', 'clan.cap']) assert.ok(learned.has(id));
assert.equal(saved.level, 70);
assert.equal(saved.stats.int, 5);
assert.ok(spent <= 207);

const tooEarly = openBuild(14);
tooEarly.select('clan.a3');
assert.match(tooEarly.detail(), /nível 23/);
tooEarly.unlock('clan.a3');
assert.deepEqual(tooEarly.saved().learned, []);

for (const [selected, rival] of [['clan.a7', 'clan.a8'], ['clan.a8', 'clan.a7']]) {
  const fork = openBuild(75);
  fork.select(selected);
  fork.unlock(selected);
  assert.ok(fork.saved().learned.includes(selected));
  assert.ok(!fork.saved().learned.includes(rival));
  fork.select(rival);
  fork.unlock(rival);
  assert.ok(!fork.saved().learned.includes(rival));
}

const switchClan = openBuild(70);
switchClan.select('clan.root');
assert.match(switchClan.detail(), /Garra de Areia/);
assert.match(switchClan.detail(), /assets\/talents\/14\.png/);
switchClan.unlock('clan.root');
assert.equal(switchClan.kunai(), '22');
switchClan.village('Leaf');
switchClan.clan('Sasayaki');
switchClan.select('clan.root');
assert.match(switchClan.detail(), /Shadow Bind/);
assert.match(switchClan.detail(), /assets\/talents\/30\.png/);
assert.equal(switchClan.kunai(), '22');
assert.deepEqual(switchClan.saved().learned, []);
const old = openBuild(70, 5, { clanTreeVersion: 0, learned: ['cb.t0', 'clan.root', 'clan.a3'] });
assert.deepEqual(old.saved().learned, ['cb.t0']);
console.log(`Clan checks passed: 15 variants, Toitsu through capstone (${spent} points), level bounds, switching and migration.`);

const general = openBuild(70, 2);
general.select('nj.t2');
assert.match(general.detail(), /Liberar tudo/);
general.unlock('nj.t2');
assert.deepEqual(general.saved().learned, ['nj.t0', 'nj.t1', 'nj.t2']);

const capstone = openBuild(70, 0);
capstone.select('cb.cap');
capstone.unlock('cb.cap');
const combatIds = capstone.saved().learned;
assert.equal(combatIds.at(-1), 'cb.cap');
const combat = new Map(data.tree.paths[0].talents.map(node => [node.id, node]));
assert.ok(combatIds.slice(0, -1).reduce((total, id) => total + combat.get(id).cost, 0) >= 60);
const choices = combatIds.map(id => combat.get(id).choice).filter(Boolean);
assert.equal(new Set(choices).size, choices.length);
console.log('General unlock checks passed: Ninjutsu prerequisites and Combat capstone.');

const illusion = openBuild(13, 1);
illusion.select('gj.t2');
assert.match(illusion.detail(), /Haze Veil/);
assert.match(illusion.detail(), /JUTSU ATIVO/);
illusion.select('gj.a1');
illusion.unlock('gj.a1');
assert.deepEqual(illusion.saved().learned, ['gj.t0', 'gj.t1', 'gj.t2', 'gj.a1']);

for (const [level, points] of [[70, 315], [71, 317], [73, 321], [75, 325], [90, 325]]) {
  const build = openBuild(level);
  assert.equal(build.text('#attributeTotal'), points);
}
const apex = openBuild(90);
apex.select('clan.apex');
apex.unlock('clan.apex');
assert.ok(!apex.saved().learned.includes('clan.apex'));
assert.equal(apex.saved().level, 75);
assert.equal(apex.text('#talentTotal'), 222);
const rank73 = openBuild(75, 0, { learned: ['cb.r75a'] });
assert.deepEqual(rank73.saved().learned, ['cb.r75a']);
const future = openBuild(75, 0, { learned: ['cb.r85a'] });
future.select('cb.r85a');
future.unlock('cb.r85a');
assert.deepEqual(future.saved().learned, []);
assert.match(future.detail(), /Requer nível 85/);
assert.match(future.html('#talentTree'), /future-talent[^>]*data-talent="cb.r85a"/);
assert.match(future.html('#talentTree'), /data-talent="nj.t0"/);
assert.match(future.html('#talentTree'), /class="wheel-center"/);
const oldLevel = openBuild(90, 0, { stats: { str: 350 } });
assert.equal(oldLevel.saved().stats.str, 330);
assert.equal(oldLevel.text('#attributeRemaining'), 0);

const guildAndSeal = openBuild(90, 5, {
  guildBuff: 10, masteries: ['Medical', 'Fire'], masteryBuffs: ['seal', 'medCorp', 'scalpel'],
  stats: { str: 45, for: 100, int: 65, agi: 50, cha: 40 }
});
assert.equal(guildAndSeal.text('#attributeUsed'), 275);
assert.equal(guildAndSeal.text('#attributeRemaining'), 50);
assert.deepEqual(guildAndSeal.saved().masteryBuffs, ['seal', 'medCorp', 'scalpel']);
assert.equal(guildAndSeal.saved().guildBuff, undefined);
assert.equal(guildAndSeal.text('#hpValue'), '1.210');
assert.equal(guildAndSeal.text('#chakraValue'), '295');
assert.equal(guildAndSeal.text('#autoValue'), '89');
assert.equal(guildAndSeal.kunai(), '48');
assert.match(guildAndSeal.html('#jutsuGrid'), /<strong>77<\/strong>/);

const conditional = openBuild(90, 5, {
  village: 'Leaf', clan: 'Sasayaki', guildBuff: 10, stats: { int: 50 }, learned: ['clan.root']
});
assert.equal(conditional.text('#stat-total-int'), '');
assert.equal(conditional.text('#shurikenValue'), '45');

const gated = openBuild(90, 5, { guildBuff: 10, masteries: ['Medical'], masteryBuffs: ['seal'], stats: { int: 60 } });
assert.deepEqual(gated.saved().masteryBuffs, []);
console.log('Nível 75, talentos futuros, migração e bônus de maestria.');

const ukiyoIcons = openBuild(90, 5, { village: 'Leaf', clan: 'Ukiyo' });
ukiyoIcons.select('clan.root');
assert.match(ukiyoIcons.detail(), /assets\/talents\/57\.png/);
assert.match(ukiyoIcons.html('#talentTree'), /class="talent-glyph" href="assets\/talents\/57\.png"/);
const ninjutsuIcons = openBuild(90, 2);
ninjutsuIcons.select('nj.t0');
assert.match(ninjutsuIcons.detail(), /assets\/talents\/12\.png/);
console.log('Local icon files, clan variants and general tree icons passed.');

const weaponScenario = openBuild(90, 0, {
  learned: ['cb.f1', 'cb.f3', 'cb.f8', 'nj.c4', 'nj.c9', 'sg.s4'],
  damageBases: { weapon: 100, charged: 100, poison: 10, summon: 100 }
});
assert.equal(weaponScenario.text('#autoValue'), '30');
assert.equal(weaponScenario.text('#criticalAutoValue'), '38,1');
assert.match(weaponScenario.text('#criticalChanceBonus'), /1 pontos/);
assert.match(weaponScenario.text('#specialDamage-weapon'), /^100,45 de dano.*crítico: 127,57/);
assert.match(weaponScenario.text('#specialDamage-charged'), /^102,25 de dano/);
assert.match(weaponScenario.text('#specialDamage-poison'), /^10,9 de dano/);
assert.match(weaponScenario.text('#specialDamage-summon'), /^102,25 de dano/);

const scenarioStats = { str: 65, int: 70 };
const ritual = { village: 'Mist', clan: 'Murasame', masteries: ['Fire', 'Wind'], stats: scenarioStats };
const combo = openBuild(90, 2, {
  ...ritual, lastMastery: 'Wind', learned: ['nj.b9', 'nj.as1', 'clan.root']
});
assert.match(combo.html('#jutsuGrid'), /Triple Phoenix Fireball Technique<\/h3>[^<]*<div[^>]*>[^<]*<\/div><\/div><\/div>\s*<div[^>]*><strong>74,92<\/strong>/);
assert.doesNotMatch(combo.html('#originSummary'), /Jutsus ocultos/);
assert.equal(combo.text('#autoValue'), '30');

const hiddenOnly = openBuild(75, 2, { ...ritual, learned: ['clan.a1'] });
const noHidden = openBuild(75, 2, ritual);
assert.match(hiddenOnly.html('#originSummary'), /Jutsus ocultos: \+0,9%/);
assert.equal(hiddenOnly.mastery(), noHidden.mastery());
assert.equal(hiddenOnly.text('#autoValue'), noHidden.text('#autoValue'));

const solo = {
  ...ritual, damageTarget: 'npc', damageFlags: ['alone', 'guildless'],
  learned: ['sg.l1', 'sg.l6', 'sg.l7', 'nj.r70a']
};
const pve = openBuild(90, 6, solo);
const duel = openBuild(90, 6, { ...solo, damageTarget: 'player', damageFlags: ['alone', 'guildless', 'duel'] });
const lowTarget = openBuild(90, 6, { ...solo, damageFlags: [...solo.damageFlags, 'below30'] });
assert.equal(pve.text('#autoValue'), '31,08');
assert.equal(duel.text('#autoValue'), '30,41');
assert.match(lowTarget.html('#jutsuGrid'), /<strong>76,54<\/strong>/);
const dawnOrDay = openBuild(90, 5, {
  village: 'Sand', clan: 'Tendo', combatTime: 'midday', learned: ['clan.b9']
});
assert.equal(dawnOrDay.text('#autoValue'), '30,42');
console.log('Dano contextual e especializado: crítico, arma, arremesso, veneno, invocação, PvE, duelo e troca de maestria.');

const direct = openBuild(70, 0, { stats: { str: 100, int: 70 } });
direct.typeStat('int', '200');
assert.equal(direct.saved().stats.int, 200);
assert.equal(direct.text('#attributeRemaining'), 25);
direct.typeStat('int', '300');
assert.equal(direct.saved().stats.int, 225);
assert.equal(direct.saved().stats.str, 100);
assert.equal(direct.text('#attributeRemaining'), 0);
direct.typeStat('int', '');
assert.equal(direct.saved().stats.int, 225);
direct.typeStat('int', '2');
assert.equal(direct.saved().stats.int, 5);
assert.equal(direct.text('#attributeRemaining'), 220);
console.log('Edição direta de atributos mantém o orçamento, mínimo e demais valores.');

const gear = openBuild(90, 0, { stats: { str: 100, int: 70 }, guildBuff: 10, learned: ['cb.t0', 'cb.f1', 'cb.b1', 'nj.t2'] });
gear.editRing(0, 0, 'stat', 'str');
gear.editRing(0, 0, 'value', '5');
gear.editRing(1, 0, 'stat', 'str');
gear.editRing(1, 0, 'value', '4');
gear.editRing(1, 1, 'stat', 'int');
gear.editRing(1, 1, 'value', '3');
assert.equal(gear.text('#stat-total-str'), '109 total');
assert.equal(gear.text('#stat-total-int'), '73 total');
assert.equal(gear.text('#shurikenValue'), '56');
assert.equal(gear.text('#attributeUsed'), 160);
gear.change('#weaponGroup', 'Sword');
assert.match(gear.html('#weaponModel'), /Adamantine Claymore/);
assert.doesNotMatch(gear.html('#weaponModel'), /Wooden Tonfa/);
gear.change('#weaponModel', 'Adamantine Claymore');
assert.equal(gear.text('#autoTechnique'), 'Adamantine Claymore');
assert.equal(gear.text('#stat-total-str'), '111 total');
assert.match(gear.html('#weaponDetails'), /STR 120 · pendente/);
assert.equal(gear.text('#autoValue'), '90,81');
assert.equal(gear.text('#criticalAutoValue'), '113,51');
assert.match(gear.mastery(), /Triple Phoenix Fireball Technique<\/h3>[^<]*<div[^>]*>[^<]*<\/div><\/div><\/div>\s*<div[^>]*><strong>73,66<\/strong>/);
const reopened = openBuild(90, 0, gear.saved());
assert.equal(reopened.text('#autoValue'), gear.text('#autoValue'));
assert.deepEqual(reopened.saved().rings, gear.saved().rings);
gear.change('#weaponGroup', 'Fan');
assert.equal(gear.saved().weapon, '');
gear.change('#weaponModel', 'Nitoryu Fan');
assert.equal(gear.text('#autoValue'), '36,16');

const tonfa = openBuild(90, 0, { weapon: 'Wooden Tonfa', stats: { str: 10, agi: 60 }, learned: ['cb.f1'] });
assert.equal(tonfa.text('#autoValue'), '55,25');
const staff = openBuild(90, 0, { weapon: 'Cursed Staff', stats: { int: 150, for: 100 }, guildBuff: 10 });
assert.equal(staff.text('#stat-total-int'), '172 total');
assert.equal(staff.text('#stat-total-for'), '85 total');
assert.equal(staff.text('#hpValue'), '890');
const mace = openBuild(90, 0, { weapon: 'Spiked Mace', stats: { str: 130 } });
assert.match(mace.text('#criticalChanceBonus'), /10 pontos/);
const incompatible = openBuild(90, 0, { weapon: 'Wooden Katana', masteries: ['Medical'], stats: { cha: 35 } });
incompatible.technique('scalpel');
assert.equal(incompatible.saved().weapon, '');
assert.equal(incompatible.text('#autoTechnique'), 'Chakra Scalpel');
console.log('Equipamentos: anéis, fórmulas por arma, talentos, requisitos base e builds salvas.');

const medicSetup = { clan: 'Ketsueki', masteries: ['Medical'], stats: { cha: 140, int: 65 } };
const medicalCard = (build, name) => build.mastery().split('</article>').find(card => card.includes(`<h3>${name}</h3>`));
const medic = openBuild(90, 7, medicSetup);
assert.match(medicalCard(medic, 'Treat Wounds'), /<strong>97<\/strong>/);
medic.select('sp.t0');
medic.unlock('sp.t0');
assert.match(medicalCard(medic, 'Treat Wounds'), /<strong>97,87<\/strong>.*CURA POR PULSO/);

const transfusion = openBuild(75, 7, { ...medicSetup, village: 'Sand', learned: ['clan.root', 'sp.t0'] });
assert.match(medicalCard(transfusion, 'Transfusion'), /<strong>8,07%<\/strong>.*CURA POR PULSO/);

const healer = openBuild(90, 7, {
  ...medicSetup, learned: ['clan.root', 'sp.t0', 'sp.a6b', 'sp.b2', 'sp.a3', 'sp.cap']
});
assert.match(medicalCard(healer, 'Treat Wounds'), /<strong>106,6<\/strong>/);
assert.match(medicalCard(healer, 'Cell Regeneration'), /<strong>85,72<\/strong>.*CURA POR PULSO/);
assert.match(medicalCard(healer, 'Mending Seal Technique'), /<strong>64,84<\/strong>.*CURA POR PULSO/);
assert.match(medicalCard(healer, 'Mystical Palm'), /<strong>39,2%<\/strong>.*VIDA MÁX\. DO ALIADO/);
assert.match(medicalCard(healer, 'Mystical Palm'), /38,86% do chakra máx\. do aliado/);
assert.match(medicalCard(healer, 'Chakra Scalpel Technique'), /<strong>—<\/strong>.*UTILIDADE/);
for (const name of ['Poison Senbon Technique', 'Chakra Transfer']) {
  assert.equal(medicalCard(healer, name), medicalCard(medic, name));
}

const emergency = openBuild(90, 7, {
  ...medicSetup, learned: healer.saved().learned, damageFlags: ['belowHalf', 'pacifist']
});
assert.match(medicalCard(emergency, 'Treat Wounds'), /<strong>124,06<\/strong>/);
assert.match(medicalCard(emergency, 'Cell Regeneration'), /<strong>99,76<\/strong>/);
assert.match(medicalCard(openBuild(69, 7, medicSetup), 'Mending Seal Technique'), /BLOQUEADO/);
assert.match(medicalCard(openBuild(72, 7, medicSetup), 'Mending Seal Technique'), /Nv\. 73[\s\S]*BLOQUEADO/);
assert.match(medicalCard(openBuild(73, 7, medicSetup), 'Mending Seal Technique'), /Nv\. 73[\s\S]*CURA POR PULSO/);
console.log('Cura médica: bônus em aliados, pulsos, ressurreição e condições de Suporte.');

const migrated = openBuild(70, 5, { clanTreeVersion: 1, learned: ['cb.t0', 'clan.root', 'clan.a3'] });
assert.deepEqual(migrated.saved().learned, ['cb.t0']);
assert.deepEqual(openBuild(70, 5, { clan: 'Ketsueki', clanTreeVersion: 1, learned: ['clan.root'] }).saved().learned, []);
const puppet = openBuild(70, 5, { clan: 'Jakusha' });
puppet.select('clan.a6');
puppet.unlock('clan.a6');
assert.match(puppet.mastery(), /Battle Puppet/);
assert.match(puppet.mastery(), /Grau 2/);
const genius = openBuild(70, 0, { village: 'Sand', clan: 'Gênio' });
genius.select('cb.b6b');
assert.match(genius.detail(), /Scorpion Throw/);
assert.doesNotMatch(genius.html('#pathTabs'), /data-path="5"/);
const ringId = 'codex-copper-spirit-rend-band';
const ringBuild = openBuild(90, 0, { ringModels: [ringId, ''], ringVariants: ['1986', ''] });
assert.equal(ringBuild.text('#stat-total-for'), '8 total');
assert.equal(ringBuild.text('#hpValue'), '274');
assert.match(ringBuild.text('#ring-summary-0'), /\+3 FORT/);
const stacked = openBuild(90, 0, { learned: ['cb.apex'], meleeStacks: 5 });
assert.equal(stacked.text('#autoValue'), '30');
assert.deepEqual(stacked.saved().learned, []);
console.log('Nin Guide: migração de clãs, variantes de Gênio, jutsus aprendidos, anéis e acúmulos.');

const substitution = 'jutsu-substitution-technique';
const invisibility = 'jutsu-cloak-of-invisibility-technique';
const loadout = openBuild(90, 1, { masteries: [], learned: ['gj.t2', 'gj.js', 'nj.js', 'sp.js'] });
assert.equal(loadout.saved().jutsuSlots.length, 15);
assert.equal((loadout.html('#jutsuSlots').match(/data-jutsu-slot=/g) || []).length, 15);
assert.match(loadout.html('#jutsuPicker'), /data-jutsu-choice="jutsu-substitution-technique"[^>]*>\s*<img[^>]*jutsu-icon-6\.png/);
assert.match(loadout.html('#jutsuPicker'), /Substituição.*Invisibilidade/);
assert.match(loadout.html('#jutsuPicker'), /data-jutsu-choice="talent:gj.t2"/);
assert.doesNotMatch(loadout.html('#jutsuPicker'), /talent:gj\.js|Jutsu Repertoire/);
loadout.select('gj.js');
assert.match(loadout.detail(), /Bônus passivo/);
loadout.select('gj.t2');
assert.match(loadout.detail(), /JUTSU ATIVO/);
assert.match(loadout.detail(), /oculta nomes e barras de vida/);
loadout.chooseJutsu(substitution);
loadout.chooseJutsu(substitution);
loadout.chooseJutsu(invisibility);
loadout.chooseJutsuSlot(14);
loadout.chooseJutsu('talent:gj.t2');
assert.equal(loadout.text('#jutsuSlotCount'), '3 / 15');
assert.deepEqual(loadout.saved().jutsuSlots.slice(0, 3), [substitution, invisibility, '']);
assert.equal(loadout.saved().jutsuSlots[14], 'talent:gj.t2');
assert.match(loadout.html('#equippedJutsuGrid'), /10 CHK · 17 s recarga/);
assert.match(loadout.html('#equippedJutsuGrid'), /15 s de duração/);
assert.match(loadout.html('#equippedJutsuGrid'), /Haze Veil/);
assert.match(loadout.html('#equippedJutsuGrid'), /clone de madeira/);
assert.match(loadout.html('#equippedJutsuGrid'), /Atacar encerra a invisibilidade/);
assert.match(loadout.html('#jutsuSlots'), /assets\/jutsus\/jutsu-icon-6\.png/);
assert.match(loadout.html('#equippedJutsuGrid'), /assets\/jutsus\/talent-236\.png/);
const restoredLoadout = openBuild(90, 1, loadout.saved());
assert.deepEqual(restoredLoadout.saved().jutsuSlots, loadout.saved().jutsuSlots);
restoredLoadout.chooseJutsuSlot(1);
restoredLoadout.removeJutsu();
assert.equal(restoredLoadout.text('#jutsuSlotCount'), '2 / 15');
assert.equal(restoredLoadout.saved().jutsuSlots[1], '');

assert.equal(openBuild(75, 1).text('#jutsuSlotCount'), '0 / 12');
const capped = openBuild(90, 1, { learned: ['gj.js', 'nj.js', 'sp.js'], jutsuSlots: [...guide.jutsus.Utility.map(jutsu => jutsu.id), 'talent:gj.js'] });
assert.equal(capped.text('#jutsuSlotCount'), '15 / 15');
const medicLoadout = openBuild(90, 7, {
  ...medicSetup, learned: ['sp.t0'], jutsuSlots: [guide.jutsus.Medical.find(jutsu => jutsu.name === 'Treat Wounds').id]
});
assert.match(medicLoadout.html('#equippedJutsuGrid'), /97,87<\/strong><small>CURA POR PULSO/);
medicLoadout.typeStat('cha', '150');
assert.match(medicLoadout.html('#equippedJutsuGrid'), /102,92<\/strong><small>CURA POR PULSO/);
console.log('Barra de jutsus: 15 espaços, utilidades, talentos ativos, passivas, persistência e recálculo.');

const navigation = openBuild(75);
navigation.flushTree();
const initialView = navigation.treeView();
const treeMarkup = navigation.html('#talentTree');
assert.ok(initialView[2] >= 4300 && initialView[3] >= 4300);
const wheel = { clientX: 480, clientY: 300, deltaY: -120, deltaMode: 0, preventDefault() {} };
for (let i = 0; i < 8; i++) navigation.treeEvent('wheel', wheel);
assert.equal(navigation.flushTree(), 1, 'Wheel events must share one animation frame');
const zoomedView = navigation.treeView();
assert.ok(zoomedView[2] < initialView[2]);
const pointer = { pointerId: 1, isPrimary: true, button: 0, clientX: 400, clientY: 300 };
navigation.treeEvent('pointerdown', pointer);
navigation.treeEvent('pointermove', { ...pointer, clientX: 440 });
navigation.treeEvent('pointermove', { ...pointer, clientX: 470 });
navigation.treeEvent('pointerup', pointer);
assert.equal(navigation.flushTree(), 1, 'Drag events must share one animation frame');
assert.ok(navigation.treeView()[0] < zoomedView[0], 'Dragging right moves the view left');
let prevented = false;
navigation.treeEvent('click', { preventDefault() { prevented = true; }, stopPropagation() {} });
assert.ok(prevented, 'A pan must not select a talent');
assert.equal(navigation.html('#talentTree'), treeMarkup, 'Navigation must not rebuild nodes');
navigation.treeButton('#treeFit');
navigation.flushTree();
assert.deepEqual(navigation.treeView(), initialView);
console.log('Mapa de talentos: zoom agrupado, arraste, seleção protegida e ajuste da visualização.');
