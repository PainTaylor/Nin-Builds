(() => {
  'use strict';
  const DATA = window.NIN_DATA;
  const CLAN_TALENTS = window.NIN_CLAN_TALENTS;
  const TALENT_ICONS = window.NIN_TALENT_ICONS;
  const WEAPONS = new Map(window.NIN_WEAPONS.map(weapon => [weapon.name, weapon]));
  const WEAPON_GROUPS = { Blunt: 'Contundentes', Fan: 'Leques', Fist: 'Punho e adagas', Pipe: 'Cachimbos', 'Seven Blades': 'Sete Espadas', Sword: 'Espadas' };
  // O NinForge usa Agilidade nestes modelos, independentemente da categoria.
  const AGILITY_WEAPONS = new Set(['Wooden Tonfa', 'Metal Tonfa', 'Blood Tonfa', 'Wooden Knuckle Blades', 'Metal Knuckle Blades', 'Blood Knuckle Blades', 'Demon Claws']);
  const RING_SLOTS = 5;
  const PATHS = DATA.tree.paths.map(path => path.id === 'clan'
    ? { ...path, unlockLevel: CLAN_TALENTS.unlockLevel, talents: CLAN_TALENTS.slots }
    : path);
  const PT = DATA.translations || {};
  const SLOT_NAMES = { 'clan.a3': 'Técnica I', 'clan.a6': 'Técnica II', 'clan.a9': 'Técnica III', 'clan.cap': 'Secreta', 'clan.apex': 'Secreta II' };
  const ATTRS = {
    str: ['Força', 'STR', 'Dano físico e armas'],
    for: ['Fortitude', 'FORT', 'Vida e resistência'],
    int: ['Intelecto', 'INT', 'Ninjutsu e ferramentas'],
    agi: ['Agilidade', 'AGI', 'Velocidade e taijutsu'],
    cha: ['Chakra', 'CHK', 'Reserva e medicina']
  };
  const VILLAGE_META = {
    Leaf: ['Folha', '木', 'Konohagakure'],
    Sand: ['Areia', '砂', 'Sunagakure'],
    Mist: ['Névoa', '霧', 'Kirigakure']
  };
  const TALENTS = new Map();
  const TALENT_JUTSUS = new Map(DATA.clans.jutsuTalents.map(entry => [entry.id, entry.gift]));
  const CLAN_PATH_INDEX = PATHS.findIndex(path => path.id === 'clan');
  const ELEMENTS = new Set(['Fire', 'Wind', 'Lightning', 'Earth', 'Water']);
  const MAX_LEVEL = 90;
  const DAMAGE_FLAGS = {
    alone: 'Sem equipe e sem aliado a até 10 tiles',
    guildless: 'Sem guilda',
    duel: 'Em duelo ou evento',
    lowHealth: 'Minha vida abaixo de 30%',
    belowHalf: 'Alvo da cura ou do ataque abaixo de 50% de vida',
    below30: 'Alvo abaixo de 30% de vida',
    controlled: 'Alvo atordoado ou imobilizado',
    slowed: 'Alvo desacelerado',
    bleeding: 'Alvo sangrando ou envenenado',
    ownPoison: 'Alvo com meu veneno',
    illusion: 'Alvo sob minha ilusão',
    hiddenTarget: 'Alvo oculto ou saiu da ocultação há até 3 s',
    firstHit: 'Primeiro golpe ao sair da ocultação',
    summon: 'Minha invocação está ativa',
    boneBlade: 'Lâmina óssea empunhada',
    fixedGaze: 'Alvo sob Fixed Gaze',
    seenCast: 'Vi o alvo conjurar há até 10 s',
    wakingEye: 'Waking Eye ativo',
    hiddenHit: 'Meu jutsu de clã acertou o alvo há até 5 s',
    rain: 'Sobre a água ou na chuva',
    pacifist: 'Sem acertar um inimigo nos últimos 8 s'
  };
  const DAMAGE_BASES = ['weapon', 'charged', 'poison', 'summon'];
  const STAT_EFFECTS = { str: 'Strength', for: 'Fortitude', int: 'Intellect', agi: 'Agility', cha: 'Chakra' };
  const MEDICAL_HEALING = {
    'Treat Wounds': 'direct',
    'Cell Regeneration': 'periodic',
    'Mystical Palm': 'revive',
    'Mending Seal Technique': 'periodic'
  };
  // Técnica avançada e escala do catálogo público do NinForge.
  const MEDICAL_JUTSUS = [...DATA.jutsus.Medical, {
    name: 'Mending Seal Technique', levelReq: 70, statReq: { stat: 'cha', value: 120 }, baseDamage: 10, scaling: .35
  }];
  const WEAPON_LABELS = { Level: 'Nível', 'Base Damage': 'Dano base', Range: 'Alcance', 'Attack Speed': 'Velocidade de ataque', Rarity: 'Raridade', 'Critical Rate': 'Chance crítica', Bonus: 'Efeito', 'Life Steal': 'Roubo de vida', 'Chakra Steal': 'Roubo de chakra' };
  const WEAPON_STAT_KEYS = new Map(Object.entries(STAT_EFFECTS).map(([key, name]) => [name.toLowerCase(), key]));
  // Referência de técnicas e escalas: NinForge.
  const MASTERY_BUFFS = {
    seal: { name: 'Cursed Seal', mastery: 'Medical', level: 35, stat: 'int', minimum: 65, note: '+25% nos atributos base' },
    medCorp: { name: 'Med Corp', mastery: 'Medical', note: '+10% no Chakra base' },
    scalpel: { name: 'Chakra Scalpel', mastery: 'Medical', level: 15, stat: 'cha', minimum: 35, attackBase: 46.25, note: 'Ataque básico escala com Chakra' },
    needle: { name: 'Pressure Point Needle', mastery: 'Taijutsu', level: 10, stat: 'str', minimum: 15, attackBase: 47.25, note: 'Ataque básico escala com Força' }
  };
  const formatDamage = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });
  PATHS.forEach((path, pathIndex) => path.talents.forEach(talent => {
    talent.pathIndex = pathIndex;
    if (talent.wait === 'Jutsu') talent.gift = TALENT_JUTSUS.get(talent.id);
    TALENTS.set(talent.id, talent);
  }));

  const initialState = {
    name: 'Meu Ninja', level: MAX_LEVEL, village: '', clan: '', masteries: [], guildBuff: 0, masteryBuffs: [],
    stats: { str: 5, for: 5, int: 5, agi: 5, cha: 5 }, learned: [], activePath: 0, selectedTalent: '',
    damageTarget: 'neutral', damageFlags: [], combatTime: '', lastMastery: '', damageBases: {}, clanTreeVersion: 1,
    weapon: '', weaponGroup: '',
    rings: Array.from({ length: 2 }, () => Array.from({ length: RING_SLOTS }, () => ({ stat: '', value: 0 })))
  };
  let state = loadInitial();
  let catalogVillage = state.village || 'Leaf';
  let treeZoom = 1;
  let treeWidth = 0;
  let treeHeight = 0;
  const $ = selector => document.querySelector(selector);
  const $$ = selector => [...document.querySelectorAll(selector)];
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const talentName = talent => PT.talentName?.[talent.name] || talent.name || 'Conexão';
  const talentText = talent => PT.talentText?.[talent.text] || talent.text || '';
  const pathName = path => PT.pathName?.[path.name] || ({ Combat: 'Combate', Genjutsu: 'Genjutsu', Ninjutsu: 'Ninjutsu', Sensory: 'Sensorial', Utility: 'Utilidade', Clan: 'Clã', Sage: 'Sábio', Support: 'Suporte' }[path.name] || path.name);
  const iconPath = id => `assets/talents/${id}.png`;
  const pathIcon = path => path.id === 'clan'
    ? TALENT_ICONS.variants[state.clan]?.['clan.root'] ?? TALENT_ICONS.groups.clan
    : TALENT_ICONS.groups[path.id];
  const talentIcon = talent => (talent.pathId === 'clan'
    ? TALENT_ICONS.variants[state.clan]?.[talent.id]
    : TALENT_ICONS.nodes[talent.id]) ?? pathIcon(PATHS[talent.pathIndex]);
  const effectLabel = bonus => PT.effectLabel?.[bonus.label] || bonus.label || bonus.effect;
  const clanMeta = clan => DATA.clans.catalogClans.find(item => item.clan === clan);
  const learnedSet = () => new Set(state.learned);
  function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }

  function loadInitial() {
    let loaded = null;
    if (location.hash.startsWith('#b=')) {
      try { loaded = JSON.parse(decodeURIComponent(escape(atob(location.hash.slice(3).replace(/-/g, '+').replace(/_/g, '/'))))); } catch (_) {}
    }
    if (!loaded) {
      try { loaded = JSON.parse(localStorage.getItem('nin.build.forge.current') || 'null'); } catch (_) {}
    }
    return sanitizeState(loaded);
  }

  function sanitizeState(value) {
    const next = structuredClone(initialState);
    if (!value || typeof value !== 'object') return next;
    next.name = String(value.name || next.name).slice(0, 40);
    next.level = clamp(Math.trunc(Number(value.level) || MAX_LEVEL), 1, MAX_LEVEL);
    next.village = DATA.villages[value.village] ? value.village : '';
    next.clan = DATA.villages[next.village]?.includes(value.clan) ? value.clan : '';
    next.masteries = Array.isArray(value.masteries) ? value.masteries.filter(item => DATA.masteries.includes(item)).slice(0, 2) : [];
    next.guildBuff = clamp(Math.trunc(Number(value.guildBuff) || 0), 0, 10);
    next.masteryBuffs = Array.isArray(value.masteryBuffs)
      ? [...new Set(value.masteryBuffs.filter(id => Object.hasOwn(MASTERY_BUFFS, id)))]
      : [];
    Object.keys(next.stats).forEach(key => next.stats[key] = clamp(Math.trunc(Number(value.stats?.[key]) || 5), 5, 350));
    next.masteryBuffs = next.masteryBuffs.filter(id => masteryBuffAvailable(id, next));
    if (next.masteryBuffs.includes('scalpel')) next.masteryBuffs = next.masteryBuffs.filter(id => id !== 'needle');
    next.weapon = WEAPONS.has(value.weapon) ? value.weapon : '';
    next.weaponGroup = WEAPONS.get(next.weapon)?.group || (Object.hasOwn(WEAPON_GROUPS, value.weaponGroup) ? value.weaponGroup : '');
    if (next.masteryBuffs.some(id => MASTERY_BUFFS[id].attackBase)) next.weapon = '';
    next.rings = next.rings.map((_, ring) => Array.from({ length: RING_SLOTS }, (_, slot) => sanitizeRingSlot(value.rings?.[ring]?.[slot])));
    next.learned = Array.isArray(value.learned) ? [...new Set(value.learned.filter(id => TALENTS.has(id)))] : [];
    next.activePath = clamp(Number(value.activePath) || 0, 0, PATHS.length - 1);
    next.selectedTalent = TALENTS.has(value.selectedTalent) ? value.selectedTalent : '';
    next.damageTarget = ['player', 'npc'].includes(value.damageTarget) ? value.damageTarget : 'neutral';
    next.damageFlags = Array.isArray(value.damageFlags)
      ? [...new Set(value.damageFlags.filter(flag => Object.hasOwn(DAMAGE_FLAGS, flag)))] : [];
    next.combatTime = ['midday', 'day', 'night'].includes(value.combatTime) ? value.combatTime : '';
    next.lastMastery = next.masteries.includes(value.lastMastery) ? value.lastMastery : '';
    for (const key of DAMAGE_BASES) {
      const base = Number(value.damageBases?.[key]);
      if (Number.isFinite(base) && base > 0) next.damageBases[key] = base;
    }
    // Os mesmos IDs de posição tinham significado e requisitos diferentes no esquema antigo.
    if (!next.clan || value.clanTreeVersion !== next.clanTreeVersion) {
      next.learned = next.learned.filter(id => TALENTS.get(id).pathId !== 'clan');
    }
    return next;
  }

  function persist() {
    try { localStorage.setItem('nin.build.forge.current', JSON.stringify(state)); } catch (_) {}
  }

  function toast(message) {
    const node = $('#toast');
    node.textContent = message;
    node.classList.add('show');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => node.classList.remove('show'), 2200);
  }

  function attributeBudget(level = state.level) {
    const bands = [[1, 50, 5], [50, 60, 4], [60, 70, 3], [70, 80, 2], [80, 90, 1]];
    return bands.reduce((points, [start, end, rate]) => points + Math.max(0, Math.min(level, end) - start) * rate, 0);
  }
  function attributeUsed() { return Object.values(state.stats).reduce((sum, value) => sum + value - 5, 0); }

  function updateAttribute(key, raw) {
    const current = state.stats[key];
    const requested = raw === '' ? NaN : Number(raw);
    const available = Math.max(0, attributeBudget() - attributeUsed());
    const maximum = Math.min(350, current + available);
    if (Number.isFinite(requested)) state.stats[key] = clamp(Math.trunc(requested), 5, maximum);
    renderAll();
    if (requested > maximum) toast('Valor ajustado aos pontos disponíveis.');
  }

  function talentTotal() { return state.level >= 2 ? 3 * (state.level - 1) : 0; }
  function talentSpent(learned = state.learned) { return learned.reduce((sum, id) => sum + (TALENTS.get(id)?.cost || 0), 0); }
  function spentInPath(pathId, except = '', learned = state.learned) { return learned.reduce((sum, id) => { const talent = TALENTS.get(id); return sum + (id !== except && talent?.pathId === pathId ? talent.cost : 0); }, 0); }

  function loadClanTree() {
    const variants = CLAN_TALENTS.variants[state.clan];
    for (const slot of PATHS[CLAN_PATH_INDEX].talents) {
      TALENTS.set(slot.id, { ...slot, ...variants?.[slot.id] });
    }
  }

  function renderAll() {
    loadClanTree();
    state.masteryBuffs = state.masteryBuffs.filter(id => masteryBuffAvailable(id));
    if (!state.masteries.includes(state.lastMastery)) state.lastMastery = '';
    const bonuses = activeBonuses();
    const weapon = WEAPONS.get(state.weapon);
    const stats = effectiveStats(bonuses, weapon);
    renderIdentity();
    renderEquipment(weapon);
    renderAttributes(stats);
    renderCombat(bonuses, stats, weapon);
    renderJutsus(bonuses, stats);
    renderDamageScenario();
    renderTalentHeader();
    renderPathTabs();
    renderTalentTree();
    renderTalentDetail();
    renderClanCatalog();
    renderSavedBuilds();
    persist();
  }

  function renderIdentity() {
    $('#characterName').value = state.name;
    $('#level').value = state.level;
    $('#levelRange').value = state.level;
    $('#levelBadge').textContent = state.level;
    $('#heroBuildName').textContent = state.name || 'Meu Ninja';
    $('#heroVillage').textContent = state.village ? VILLAGE_META[state.village][0] : 'Sem vila';
    $('#heroClan').textContent = state.clan || 'Sem clã';
    $('#heroLevel').textContent = `Nível ${state.level}`;
    $('#villageOptions').innerHTML = Object.entries(VILLAGE_META).map(([key, [label, sigil, subtitle]]) => `
      <button class="choice-card ${state.village === key ? 'active' : ''}" data-village="${key}">
        <span class="sigil">${sigil}</span><strong>${label}</strong><small>${subtitle}</small>
      </button>`).join('');
    const chooser = $('#clanChooser');
    chooser.classList.toggle('hidden', !state.village);
    if (state.village) {
      $('#selectedVillageLabel').textContent = VILLAGE_META[state.village][0];
      $('#clanOptions').innerHTML = DATA.villages[state.village].map(clan => {
        const meta = clanMeta(clan);
        return `<button class="choice-card ${state.clan === clan ? 'active' : ''}" data-clan="${clan}"><strong>${esc(clan)}</strong><small>${esc(PT.clanMeaning?.[meta?.meaning] || meta?.meaning || '')}</small></button>`;
      }).join('');
    }
    $('#masteryOptions').innerHTML = DATA.masteries.map(mastery => `<button class="mastery-chip ${state.masteries.includes(mastery) ? 'active' : ''}" data-mastery="${esc(mastery)}" ${state.masteries.length >= 2 && !state.masteries.includes(mastery) ? 'disabled' : ''}>${esc(mastery)}</button>`).join('');
    $('#guildBuff').value = state.guildBuff;
    $('#guildBuffValue').textContent = `${state.guildBuff}%`;
    const techniques = Object.entries(MASTERY_BUFFS).filter(([, buff]) => state.masteries.includes(buff.mastery));
    $('#masteryBuffs').hidden = techniques.length === 0;
    $('#masteryBuffOptions').innerHTML = techniques.map(([id, buff]) => {
      const requirement = buff.stat ? ` · Nv. ${buff.level}, ${buff.minimum} ${ATTRS[buff.stat][1]} base` : '';
      return `<button type="button" class="mastery-chip ${state.masteryBuffs.includes(id) ? 'active' : ''}" data-mastery-buff="${id}" aria-pressed="${state.masteryBuffs.includes(id)}" ${masteryBuffAvailable(id) ? '' : 'disabled'}><strong>${buff.name}</strong><small>${buff.note}${requirement}</small></button>`;
    }).join('');
  }

  function masteryBuffAvailable(id, build = state) {
    const buff = MASTERY_BUFFS[id];
    return build.masteries.includes(buff.mastery) &&
      (!buff.stat || (build.level >= buff.level && build.stats[buff.stat] >= buff.minimum));
  }

  function sanitizeRingSlot(slot) {
    const value = Math.trunc(Number(slot?.value));
    return { stat: Object.hasOwn(ATTRS, slot?.stat) ? slot.stat : '', value: Number.isSafeInteger(value) ? value : 0 };
  }

  function weaponAttack(weapon, stats) {
    const base = Number(weapon.stats['Base Damage']);
    if (weapon.group === 'Fan') {
      return base + Math.floor(stats.str * .18) + 4 - (weapon.buffs?.Bonus === 'Twin Projectile' ? 6 : 0);
    }
    const stat = AGILITY_WEAPONS.has(weapon.name) ? 'agi' : 'str';
    return 23 + base + Math.floor(stats[stat] * .2);
  }

  function renderEquipment(weapon) {
    const group = $('#weaponGroup');
    if (!group.innerHTML) {
      group.innerHTML = '<option value="">Sem arma</option>' + Object.entries(WEAPON_GROUPS)
        .map(([key, label]) => `<option value="${key}">${label}</option>`).join('');
    }
    group.value = state.weaponGroup;
    const model = $('#weaponModel');
    if (model.dataset.group !== state.weaponGroup) {
      model.dataset.group = state.weaponGroup;
      const models = [...WEAPONS.values()].filter(item => item.group === state.weaponGroup);
      model.innerHTML = '<option value="">Nenhum modelo</option>' + models
        .map(item => `<option value="${esc(item.name)}">${esc(item.name)}</option>`).join('');
    }
    const technique = state.masteryBuffs.find(id => MASTERY_BUFFS[id].attackBase);
    group.disabled = Boolean(technique);
    model.disabled = Boolean(technique) || !state.weaponGroup;
    model.value = state.weapon;
    const note = $('#weaponNote');
    note.hidden = !technique;
    note.textContent = technique ? `${MASTERY_BUFFS[technique].name} ocupa o ataque básico.` : '';
    $('#weaponDetails').innerHTML = weapon ? weaponDetails(weapon) : '';

    const rings = $('#ringSlots');
    if (!rings.innerHTML) {
      const options = '<option value="">Nenhum</option>' + Object.entries(ATTRS)
        .map(([key, [name]]) => `<option value="${key}">${name}</option>`).join('');
      rings.innerHTML = ['Alfa', 'Beta'].map((name, ring) => `<fieldset><legend>Anel ${name}</legend>
        ${Array.from({ length: RING_SLOTS }, (_, slot) => `<div class="ring-slot">
          <select class="text-input" id="ring-stat-${ring}-${slot}" data-ring="${ring}" data-slot="${slot}" data-field="stat" aria-label="Atributo ${slot + 1} do anel ${name}">${options}</select>
          <input class="text-input" type="number" step="1" placeholder="0" id="ring-value-${ring}-${slot}" data-ring="${ring}" data-slot="${slot}" data-field="value" aria-label="Valor ${slot + 1} do anel ${name}">
        </div>`).join('')}</fieldset>`).join('');
    }
    state.rings.forEach((slots, ring) => slots.forEach(({ stat, value }, slot) => {
      $(`#ring-stat-${ring}-${slot}`).value = stat;
      const input = $(`#ring-value-${ring}-${slot}`);
      if (document.activeElement !== input) input.value = value || '';
    }));
  }

  function weaponDetails(weapon) {
    const attributes = Object.entries(weapon.requirements || {}).map(([key, minimum]) => {
      const stat = WEAPON_STAT_KEYS.get(key.toLowerCase());
      const current = key === 'Level' ? state.level : state.stats[stat];
      const label = key === 'Level' ? 'Nv.' : ATTRS[stat]?.[1] || key;
      return `<span class="${current < minimum ? 'gear-unmet' : ''}">${esc(label)} ${esc(minimum)}${current < minimum ? ' · pendente' : ''}</span>`;
    });
    const stats = Object.entries(weapon.stats);
    if (!('Range' in weapon.stats) && ['Blunt', 'Fist', 'Seven Blades', 'Sword'].includes(weapon.group)) stats.push(['Range', 1]);
    const scale = weapon.group === 'Fan' ? 'STR × 0,18' : `${AGILITY_WEAPONS.has(weapon.name) ? 'AGI' : 'STR'} × 0,2`;
    const describe = ([key, value]) => {
      const stat = WEAPON_STAT_KEYS.get(key.toLowerCase());
      return `<span>${esc(ATTRS[stat]?.[0] || WEAPON_LABELS[key] || key)} ${esc(value)}</span>`;
    };
    return `<div class="gear-data">${attributes.join('')}</div>
      <div class="gear-data">${[...stats, ...Object.entries(weapon.buffs || {})].map(describe).join('')}<span>Escala ${scale}</span></div>`;
  }

  function effectiveStats(bonuses, weapon) {
    const ringBonuses = { str: 0, for: 0, int: 0, agi: 0, cha: 0 };
    for (const { stat, value } of state.rings.flat()) {
      if (stat) ringBonuses[stat] += value;
    }
    const weaponBuffs = new Map(Object.entries(weapon?.buffs || {}).map(([key, value]) => [key.toLowerCase(), String(value)]));
    return Object.fromEntries(Object.entries(state.stats).map(([key, base]) => {
      const guild = Math.floor(base * state.guildBuff / 100);
      const seal = state.masteryBuffs.includes('seal') ? Math.floor(base * .25) : 0;
      const medCorp = key === 'cha' && state.masteryBuffs.includes('medCorp') ? Math.floor(base * .10) : 0;
      const talent = Math.floor(base * (bonuses.get(STAT_EFFECTS[key]) || 0) / 10000);
      const buff = weaponBuffs.get(STAT_EFFECTS[key].toLowerCase()) || '0';
      const amount = Number.parseFloat(buff);
      const equipment = buff.endsWith('%') ? Math.floor(base * amount / 100) : amount;
      return [key, base + guild + seal + medCorp + talent + ringBonuses[key] + equipment];
    }));
  }

  function renderAttributes(stats) {
    const total = attributeBudget();
    const used = attributeUsed();
    const remaining = total - used;
    $('#attributeRemaining').textContent = remaining;
    $('#attributeRemaining').style.color = remaining < 0 ? 'var(--red)' : '';
    $('#attributeUsed').textContent = used;
    $('#attributeTotal').textContent = total;
    $('#budgetFill').style.width = `${Math.min(100, total ? used / total * 100 : 0)}%`;
    $('#budgetFill').style.background = remaining < 0 ? 'var(--red)' : '';
    const list = $('#attributeList');
    if (!list.innerHTML) {
      list.innerHTML = Object.entries(ATTRS).map(([key, [name, abbr, note]]) => `
        <div class="attribute-row">
          <label class="attribute-name" for="stat-${key}"><strong>${name} <small>${abbr}</small></strong><small>${note}</small></label>
          <button type="button" id="stat-lower-${key}" class="stat-btn" data-stat="${key}" data-delta="-1" aria-label="Diminuir ${name}">−</button>
          <div class="stat-value"><input type="number" id="stat-${key}" data-stat-value="${key}" min="5" step="1" inputmode="numeric"><small id="stat-total-${key}" title="Atributo com bônus"></small></div>
          <button type="button" id="stat-raise-${key}" class="stat-btn" data-stat="${key}" data-delta="1" aria-label="Aumentar ${name}">+</button>
        </div>`).join('');
    }
    for (const key of Object.keys(ATTRS)) {
      const base = state.stats[key];
      const field = $(`#stat-${key}`);
      field.value = base;
      field.max = Math.min(350, base + Math.max(0, remaining));
      $(`#stat-total-${key}`).textContent = stats[key] === base ? '' : `${stats[key]} total`;
      $(`#stat-lower-${key}`).disabled = base <= 5;
      $(`#stat-raise-${key}`).disabled = base >= field.max;
    }
  }

  function combatConditions() {
    const active = new Set(state.damageFlags);
    const conditions = new Set(['None']);
    const addWhen = (test, condition) => { if (test) conditions.add(condition); };
    addWhen(active.has('alone'), 'Teamless');
    addWhen(active.has('alone') && !active.has('duel'), 'Alone');
    addWhen(active.has('guildless') && !state.guildBuff, 'Guildless');
    addWhen(conditions.has('Guildless') && !active.has('duel'), 'Unaffiliated');
    addWhen(state.combatTime === 'day' || state.combatTime === 'midday', 'Day');
    addWhen(state.combatTime === 'midday', 'Midday');
    addWhen(state.combatTime === 'night', 'Night');
    addWhen(active.has('below30'), 'TargetBelow30');
    addWhen(active.has('belowHalf') || active.has('below30'), 'TargetBelowHalf');
    addWhen(active.has('controlled'), 'TargetControlled');
    addWhen(active.has('controlled') || active.has('slowed'), 'TargetSlowed');
    addWhen(active.has('bleeding') || active.has('ownPoison'), 'TargetBleeding');
    const direct = {
      lowHealth: 'LowHealth', summon: 'SummonOut', boneBlade: 'BoneBladeDrawn',
      fixedGaze: 'TargetFixedGaze', seenCast: 'TargetSeenCasting', wakingEye: 'WakingEye',
      hiddenHit: 'TargetHitByHiddenJutsu', rain: 'OnWaterOrInRain', pacifist: 'Pacifist'
    };
    for (const [flag, condition] of Object.entries(direct)) addWhen(active.has(flag), condition);
    return conditions;
  }

  function activeBonuses() {
    const conditions = combatConditions();
    const totals = new Map();
    for (const id of state.learned) {
      const talent = TALENTS.get(id);
      if (!talent || !pathUnlocked(PATHS[talent.pathIndex]) || state.level < talent.level) continue;
      for (const bonus of talent.bonuses || []) {
        if (bonus.unit !== 'Percent' || !conditions.has(bonus.condition || 'None') ||
          ((!bonus.condition || bonus.condition === 'None') && bonus.conditionText)) continue;
        totals.set(bonus.effect, (totals.get(bonus.effect) || 0) + bonus.value);
      }
    }
    return totals;
  }

  function applyBonuses(base, bonuses, effects, damage = false) {
    const selectedEffects = [...effects];
    if (damage) {
      const hasFlag = flag => state.damageFlags.includes(flag);
      if (state.damageTarget === 'player') {
        selectedEffects.push('PlayerDamage');
        if (hasFlag('illusion')) selectedEffects.push('IllusionTargetDamage');
        if (hasFlag('hiddenTarget')) selectedEffects.push('HiddenTargetDamage');
      }
      if (state.damageTarget === 'npc') selectedEffects.push('DamageToNpcs');
      if (hasFlag('firstHit')) selectedEffects.push('DamageOutOfHiding');
      if (hasFlag('ownPoison')) selectedEffects.push('PoisonedTargetDamage');
    }
    const total = selectedEffects.reduce((sum, effect) => sum + (bonuses.get(effect) || 0), 0);
    return { amount: base * (1 + total / 10000), percent: total / 100 };
  }

  function jutsuDamageEffects(mastery, stat) {
    const effects = ['JutsuDamage', 'AllDamage'];
    if (ELEMENTS.has(mastery)) effects.push('ElementalJutsuDamage', 'MasteredNatureDamage', `${mastery}JutsuDamage`);
    if (mastery === 'Taijutsu') effects.push('TaijutsuDamage');
    if (mastery === 'Weapon Master') effects.push('WeaponDamage');
    if (mastery === 'Medical' && stat === 'int') effects.push('MedicalJutsuDamage');
    if (state.masteries.includes(state.lastMastery) && state.lastMastery !== mastery) effects.push('MasterySwitchDamage');
    return effects;
  }

  function renderDamageScenario() {
    $('#damageFlags').innerHTML = Object.entries(DAMAGE_FLAGS).map(([id, label]) =>
      `<label><input type="checkbox" data-damage-flag="${id}" ${state.damageFlags.includes(id) ? 'checked' : ''} ${id === 'guildless' && state.guildBuff ? 'disabled' : ''}> ${label}</label>`).join('');
    $('#combatTime').value = state.combatTime;
    $('#previousMastery').innerHTML = '<option value="">Nenhum recente</option>' + state.masteries.map(mastery =>
      `<option value="${esc(mastery)}">${esc(mastery)}</option>`).join('');
    $('#previousMastery').value = state.lastMastery;
    for (const id of DAMAGE_BASES) {
      const input = $(`#baseDamage-${id}`);
      if (document.activeElement !== input) input.value = state.damageBases[id] || '';
    }
  }

  function renderSpecialDamage(bonuses, auto, meleeEffects, weapon) {
    const criticalScale = 1.25 + (bonuses.get('MeleeCriticalDamage') || 0) / 10000;
    const criticalAuto = applyBonuses(auto * criticalScale, bonuses, meleeEffects, true).amount;
    $('#criticalAutoValue').textContent = formatDamage.format(criticalAuto);
    $('#criticalScale').textContent = `${formatDamage.format(criticalScale)}× o golpe normal`;
    const weaponChance = Number.parseFloat(weapon?.buffs?.['Critical Rate']) || 0;
    const chance = ((bonuses.get('MeleeCriticalChance') || 0) + (bonuses.get('CriticalChance') || 0)) / 100 + weaponChance;
    $('#criticalChanceBonus').textContent = chance ? `${formatDamage.format(chance)} pontos percentuais de chance crítica extra` : '';

    const cases = {
      weapon: [['MeleeDamage', 'WeaponDamage', 'AllDamage'], true],
      charged: [['WeaponDamage', 'ChargedThrowDamage', 'AllDamage'], true],
      poison: [['PoisonTickDamage', 'PoisonedTargetDamage'], false],
      summon: [['SummonDamage'], false]
    };
    for (const [id, [effects, directHit]] of Object.entries(cases)) {
      if (id === 'weapon' && weapon) continue;
      const base = state.damageBases[id];
      const { amount, percent } = applyBonuses(base || 0, bonuses, effects, directHit);
      const critical = id === 'weapon' && base ? ` · crítico: ${formatDamage.format(amount * criticalScale)}` : '';
      $(`#specialDamage-${id}`).textContent = base
        ? `${formatDamage.format(amount)} de dano · ${formatDamage.format(percent)}% de bônus${critical}`
        : `${formatDamage.format(percent)}% de bônus · informe o dano base`;
    }
  }

  function renderCombat(bonuses, stats, weapon) {
    const f = DATA.formulas;
    const hp = f.hpBase + stats.for * f.hpScale;
    const chakra = f.chakraBase + stats.cha * f.chakraScale;
    const technique = state.masteryBuffs.map(id => MASTERY_BUFFS[id]).find(buff => buff.attackBase);
    const attackScale = technique ? Math.floor(technique.attackBase + stats[technique.stat] * .25)
      : Math.floor((stats[f.unarmedStat] - 5) * f.unarmedScale);
    const auto = weapon ? weaponAttack(weapon, stats) : 5 + Math.floor(state.level / 3) + attackScale;
    const tool = (base, stat, scale) => base + Math.floor(stats[stat] * scale);
    const show = (id, base, effects, damage) => {
      $(id).textContent = formatDamage.format(applyBonuses(base, bonuses, effects, damage).amount);
    };
    $('#damageTarget').value = state.damageTarget;
    $('#autoTechnique').textContent = weapon?.name || technique?.name || 'desarmado';
    $('#manualWeaponDamage').hidden = Boolean(weapon);
    show('#hpValue', hp, ['MaxHealth']);
    show('#chakraValue', chakra, ['MaxChakra']);
    const meleeEffects = ['MeleeDamage', 'AllDamage'];
    if (weapon) meleeEffects.push('WeaponDamage');
    else if (technique?.name !== 'Chakra Scalpel') meleeEffects.push('TaijutsuDamage');
    show('#autoValue', auto, meleeEffects, true);
    const thrownEffects = ['WeaponDamage', 'NinjaToolDamage', 'AllDamage'];
    show('#kunaiValue', tool(f.kunaiBase, f.kunaiStat, f.kunaiScale), thrownEffects, true);
    show('#shurikenValue', tool(f.shurikenBase, f.shurikenStat, f.shurikenScale), thrownEffects, true);
    show('#senbonValue', tool(f.senbonBase, f.senbonStat, f.senbonScale), thrownEffects, true);
    const origin = state.village ? `<strong>${VILLAGE_META[state.village][0]}</strong>${state.clan ? ` · ${esc(state.clan)}` : ' · escolha um clã'}` : '<strong>Origem pendente</strong> · escolha uma vila';
    const mastery = state.masteries.length ? state.masteries.join(' + ') : 'Escolha suas maestrias';
    const hidden = bonuses.get('HiddenJutsuDamage') / 100 || 0;
    const clanDamage = state.clan && hidden ? `<br>Jutsus ocultos: ${hidden > 0 ? '+' : ''}${formatDamage.format(hidden)}% de dano` : '';
    $('#originSummary').innerHTML = `${origin}<br>${esc(mastery)}${clanDamage}`;
    renderSpecialDamage(bonuses, auto, meleeEffects, weapon);
  }

  function renderJutsus(bonuses, stats) {
    const host = $('#jutsuGrid');
    if (!state.masteries.length) {
      host.innerHTML = '<div class="empty-state"><strong>Escolha suas maestrias</strong>Os jutsus, requisitos e dano calculado aparecerão aqui.</div>';
      return;
    }
    const cards = [];
    state.masteries.forEach(mastery => (mastery === 'Medical' ? MEDICAL_JUTSUS : DATA.jutsus[mastery] || []).forEach(jutsu => {
      const stat = jutsu.statReq?.stat || 'int';
      const abbr = ATTRS[stat]?.[1] || stat.toUpperCase();
      const unlocked = state.level >= jutsu.levelReq && state.stats[stat] >= (jutsu.statReq?.value || 0);
      const healing = mastery === 'Medical' && MEDICAL_HEALING[jutsu.name];
      const revive = healing === 'revive';
      const transfer = mastery === 'Medical' && jutsu.name === 'Chakra Transfer';
      const utility = mastery === 'Medical' && !healing && !transfer && !jutsu.baseDamage && !jutsu.scaling;
      // Porcentagem de vida e chakra recuperados ao reviver, conforme a wiki comunitária.
      const base = revive ? 10 + stats.cha * .2 : jutsu.baseDamage + Math.floor(stats[stat] * jutsu.scaling);
      const damage = !healing && !transfer && base !== 0;
      const effects = healing ? ['HealingDone', 'HealingOnOthers'] : [];
      if (healing === 'periodic') effects.push('HealOverTime');
      if (revive) effects.push('RevivedVitals');
      if (damage) effects.push(...jutsuDamageEffects(mastery, stat));
      const result = applyBonuses(base, bonuses, effects, damage);
      const talentBonus = result.percent ? ` · ${result.percent > 0 ? '+' : ''}${formatDamage.format(result.percent)}% dos talentos` : '';
      const criticalBonus = ((bonuses.get('CriticalChance') || 0) +
        (mastery === 'Lightning' ? bonuses.get('LightningCriticalChance') || 0 : 0)) / 100;
      const criticalNote = damage && criticalBonus ? ` · +${formatDamage.format(criticalBonus)} p.p. chance crítica` : '';
      const metric = revive ? 'VIDA MÁX. DO ALIADO' : healing === 'periodic' ? 'CURA POR PULSO' : healing ? 'CURA EM ALIADO'
        : transfer ? 'CHAKRA' : utility ? 'UTILIDADE' : 'DANO';
      const amount = revive ? `${formatDamage.format(clamp(result.amount, 0, 100))}%` : utility ? '—' : formatDamage.format(result.amount);
      const formula = revive
        ? `10% da vida máx. + ${abbr} × 0,2 p.p.${talentBonus} · ${formatDamage.format(clamp(applyBonuses(base, bonuses, ['RevivedVitals']).amount, 0, 100))}% do chakra máx. do aliado`
        : utility ? '' : `${jutsu.baseDamage} base + ${abbr} × ${String(jutsu.scaling).replace('.', ',')}${talentBonus}${criticalNote}`;
      cards.push(`<article class="jutsu-card ${unlocked ? '' : 'locked'}">
        <div><span class="mastery">${esc(mastery.toUpperCase())}</span><h3>${esc(jutsu.name)}</h3><div class="requirements">Nv. ${jutsu.levelReq} · ${abbr} ${jutsu.statReq?.value || 0}</div></div>
        <div class="jutsu-damage"><strong>${amount}</strong><small>${unlocked ? metric : 'BLOQUEADO'}</small></div>
        ${formula ? `<div class="jutsu-formula">${formula}</div>` : ''}
      </article>`);
    }));
    host.innerHTML = cards.join('');
  }

  function renderTalentHeader() {
    const total = talentTotal();
    const spent = talentSpent();
    $('#talentTotal').textContent = total;
    $('#talentSpent').textContent = `${spent} gastos`;
    $('#talentRemaining').textContent = total - spent;
    const ready = Boolean(state.village && state.clan);
    $('#talentos').hidden = !ready;
    $('#talentNav').hidden = !ready;
    const gate = $('#talentGate');
    gate.classList.toggle('ready', ready);
    gate.textContent = ready ? `${VILLAGE_META[state.village][0]} · ${state.clan}` : '';
  }

  function pathUnlocked(path) {
    if (!state.village || !state.clan) return false;
    return state.level >= path.unlockLevel;
  }

  function renderPathTabs() {
    const host = $('#pathTabs');
    host.innerHTML = PATHS.map((path, index) => {
      const learned = state.learned.filter(id => TALENTS.get(id)?.pathId === path.id).length;
      const locked = !pathUnlocked(path);
      const label = path.id === 'clan' && state.clan ? `Clã: ${state.clan}` : pathName(path);
      return `<button class="path-tab ${index === state.activePath ? 'active' : ''} ${locked ? 'locked' : ''}" data-path="${index}" aria-pressed="${index === state.activePath}"><img class="path-icon" src="${iconPath(pathIcon(path))}" width="22" height="22" alt=""><b>${esc(label)}</b><span>${locked ? `Nv. ${path.unlockLevel}` : learned}</span></button>`;
    }).join('');
  }

  function choiceRival(talent, learned) {
    if (!talent.choice) return '';
    return learned.find(id => id !== talent.id && TALENTS.get(id)?.choice === talent.choice) || '';
  }

  function hasPendingJutsu(talent) {
    return talent.wait === 'Jutsu' && Boolean(talent.gift?.name);
  }

  function blockedForRelease(talent) {
    return talent.wait && talent.wait !== 'None' && !hasPendingJutsu(talent);
  }

  function checkLearn(talent, learned = state.learned, budget = talentTotal()) {
    if (!state.village || !state.clan) return { ok: false, reason: 'Escolha vila e clã primeiro.' };
    const path = PATHS[talent.pathIndex];
    if (state.level < path.unlockLevel) return { ok: false, reason: `A árvore abre no nível ${path.unlockLevel}.` };
    if (!talent.name) return { ok: false, reason: 'Este nó apenas conecta talentos.' };
    if (blockedForRelease(talent)) return { ok: false, reason: 'Conteúdo marcado para uma atualização posterior.' };
    if (state.level < talent.level) return { ok: false, reason: `Requer nível ${talent.level}.` };
    if (!talent.isRoot && !(talent.parents || []).some(id => learned.includes(id))) return { ok: false, reason: 'Aprenda ao menos um talento anterior.' };
    const rival = choiceRival(talent, learned);
    if (rival) return { ok: false, reason: `Escolha exclusiva com ${talentName(TALENTS.get(rival))}.` };
    const pathSpent = spentInPath(talent.pathId, '', learned);
    if (talent.pathPointsNeeded > pathSpent) return { ok: false, reason: `Requer ${talent.pathPointsNeeded} pontos nesta árvore (${pathSpent} atuais).` };
    if (talentSpent(learned) + talent.cost > budget) return { ok: false, reason: 'Pontos de talento insuficientes.' };
    return { ok: true, reason: '' };
  }

  function planTalentUnlock(target) {
    const path = PATHS[target.pathIndex];
    if (!pathUnlocked(path)) return { reason: `A árvore abre no nível ${path.unlockLevel}.` };
    if (target.level > state.level) return { reason: `Requer nível ${target.level}.` };
    if (blockedForRelease(target)) return checkLearn(target);
    const rival = choiceRival(target, state.learned);
    if (rival) return { reason: `Escolha exclusiva com ${talentName(TALENTS.get(rival))}.` };

    const pathNodes = path.talents.map(slot => TALENTS.get(slot.id));
    const progressionNodes = pathNodes.filter(node => node.name && !node.gift)
      .sort((a, b) => a.cost - b.cost);

    function findRoute(node, learned, required = []) {
      if (learned.includes(node.id)) return learned;
      const reserved = [...required, node];
      const conflicts = candidate => reserved.some(item =>
        candidate.id !== item.id && item.choice && candidate.choice === item.choice);
      if (conflicts(node) || choiceRival(node, learned)) return null;

      let options = [learned];
      if (!node.isRoot && !node.parents.some(id => learned.includes(id))) {
        options = node.parents.map(id => findRoute(TALENTS.get(id), learned, reserved)).filter(Boolean);
      }
      const routes = options.map(route => finishRoute(node, route, conflicts)).filter(Boolean);
      return routes.sort((a, b) => talentSpent(a) - talentSpent(b))[0] || null;
    }

    function finishRoute(node, route, conflicts) {
      // Pontos adicionais exigidos pelo nó vêm da mesma árvore.
      while (spentInPath(path.id, '', route) < node.pathPointsNeeded) {
        const extra = progressionNodes.find(candidate =>
          candidate.id !== node.id && !route.includes(candidate.id) &&
          !conflicts(candidate) && checkLearn(candidate, route, Infinity).ok);
        if (!extra) return null;
        route = [...route, extra.id];
      }
      if (!checkLearn(node, route, Infinity).ok) return null;
      return [...route, node.id];
    }

    let goals = [target];
    if (path.id === 'clan' && target.gift) {
      const ordered = clanJutsus(state.clan);
      goals = ordered.slice(0, ordered.findIndex(jutsu => jutsu.id === target.id) + 1)
        .map(jutsu => TALENTS.get(jutsu.id));
    }

    let learned = state.learned;
    for (const [index, node] of goals.entries()) {
      learned = findRoute(node, learned, goals.slice(index + 1));
      if (!learned) return { reason: 'Nenhum caminho disponível com o nível e os talentos atuais.' };
    }
    const added = learned.slice(state.learned.length);
    const cost = talentSpent(added);
    const missing = Math.max(0, talentSpent(learned) - talentTotal());
    return { learned, added, cost, reason: missing ? `Faltam ${missing} pontos de talento.` : '' };
  }

  function renderTalentUnlock(talent, isLearned) {
    if (isLearned || !talent.name) return '';
    const plan = planTalentUnlock(talent);
    const nodes = (plan.added || []).map(id => `<li>${esc(talentName(TALENTS.get(id)))}</li>`).join('');
    return `<div class="talent-unlock">
      ${nodes ? `<details><summary>${plan.added.length} nós · ${plan.cost} pontos de talento</summary><ol>${nodes}</ol></details>` : ''}
      <button type="button" class="talent-action" data-unlock-path="${talent.id}" ${plan.reason ? 'disabled' : ''}>Liberar tudo</button>
      ${plan.reason ? `<p class="detail-reason">${esc(plan.reason)}</p>` : ''}
    </div>`;
  }

  function checkRemove(talent) {
    const learned = learnedSet();
    for (const child of PATHS[talent.pathIndex].talents) {
      if (!learned.has(child.id) || !(child.parents || []).includes(talent.id)) continue;
      const alternate = (child.parents || []).some(id => id !== talent.id && learned.has(id));
      if (!alternate) return { ok: false, reason: `Remova ${talentName(child)} antes.` };
    }
    const after = spentInPath(talent.pathId, talent.id);
    const blocked = state.learned.map(id => TALENTS.get(id)).find(item => item?.pathId === talent.pathId && item.id !== talent.id && item.pathPointsNeeded > after);
    if (blocked) return { ok: false, reason: `${talentName(blocked)} depende dos pontos gastos nesta árvore.` };
    return { ok: true, reason: '' };
  }

  function wrapLabel(text, max = 18) {
    const words = text.split(/\s+/);
    const lines = [];
    let line = '';
    const shorten = value => value.length > max ? `${value.slice(0, max - 1)}…` : value;
    for (const word of words) {
      const next = line ? `${line} ${word}` : word;
      if (line && next.length > max) {
        lines.push(shorten(line));
        line = word;
      } else line = next;
    }
    if (line) lines.push(shorten(line));
    if (lines.length > 2 && !lines[1].endsWith('…')) lines[1] = `${lines[1].slice(0, max - 1)}…`;
    return lines.slice(0, 2);
  }

  function syncTreePan() {
    const host = $('#treeScroll');
    const pan = $('#treePan');
    const max = Math.max(0, (host.scrollWidth - host.clientWidth) || 0);
    pan.max = max;
    pan.value = Math.min(max, Math.round(host.scrollLeft || 0));
    pan.disabled = max === 0;
  }

  function resizeTree() {
    const svg = $('#talentTree');
    svg.setAttribute('width', Math.max(1, Math.round(treeWidth * treeZoom)));
    svg.setAttribute('height', Math.max(1, Math.round(treeHeight * treeZoom)));
    $('#treeZoomValue').textContent = `${Math.round(treeZoom * 100)}%`;
    $('#treeZoomOut').disabled = treeZoom <= .08;
    $('#treeZoomIn').disabled = treeZoom >= 2;
    syncTreePan();
  }

  function setTreeZoom(next, fit = false) {
    const host = $('#treeScroll');
    const x = host.scrollLeft + host.clientWidth / 2;
    const y = host.scrollTop + host.clientHeight / 2;
    const before = treeZoom;
    treeZoom = clamp(next, .08, 2);
    resizeTree();
    host.scrollLeft = fit ? 0 : x * treeZoom / before - host.clientWidth / 2;
    host.scrollTop = fit ? 0 : y * treeZoom / before - host.clientHeight / 2;
    syncTreePan();
  }

  function renderTalentTree() {
    const path = PATHS[state.activePath];
    const svg = $('#talentTree');
    $('#activePathName').textContent = path.id === 'clan' && state.clan ? `Clã ${state.clan}` : pathName(path);
    const count = path.talents.filter(slot => TALENTS.get(slot.id)?.name).length;
    $('#activePathMeta').textContent = `${count} talentos · abre no nível ${path.unlockLevel}`;
    if (!path.talents.length) { svg.innerHTML = ''; return; }
    const radii = { Apex: 22, Capstone: 20, Grand: 18, Major: 16 };
    const nodes = path.talents.map(slot => {
      const talent = TALENTS.get(slot.id);
      return { talent, x: talent.x * 2.4, y: talent.y * 1.6,
        radius: talent.name ? radii[talent.size] || 13 : 3 };
    });
    const xs = nodes.map(node => node.x); const ys = nodes.map(node => node.y);
    const minX = Math.min(...xs) - 90; const maxX = Math.max(...xs) + 90;
    const minY = Math.min(...ys) - 95; const maxY = Math.max(...ys) + 95;
    treeWidth = maxX - minX;
    treeHeight = maxY - minY;
    svg.setAttribute('viewBox', `${minX} ${minY} ${treeWidth} ${treeHeight}`);
    const byId = new Map(nodes.map(node => [node.talent.id, node]));
    const learned = learnedSet();
    let html = '';
    nodes.forEach(({ talent, x, y }) => (talent.parents || []).forEach(parentId => {
      const parent = byId.get(parentId); if (!parent) return;
      html += `<line class="talent-edge ${learned.has(talent.id) && learned.has(parentId) ? 'learned' : ''}" x1="${parent.x}" y1="${parent.y}" x2="${x}" y2="${y}"></line>`;
    }));
    const occupied = nodes.map(({ x, y, radius }) => ({
      left: x - radius - 4, right: x + radius + 4, top: y - radius - 4, bottom: y + radius + 4
    }));
    nodes.forEach(({ talent, x, y, radius }) => {
      const isLearned = learned.has(talent.id);
      const status = isLearned ? 'learned' : checkLearn(talent).ok ? 'available' : 'locked';
      const name = talentName(talent);
      const lines = talent.name ? wrapLabel(name) : [];
      let label = '';
      if (lines.length) {
        const halfWidth = Math.max(...lines.map(line => line.length)) * 4.1 + 6;
        const lineHeight = 19;
        const height = lines.length * lineHeight;
        for (const top of [y + radius + 7, y - radius - height - 7]) {
          const box = { left: x - halfWidth, right: x + halfWidth, top, bottom: top + height };
          if (occupied.some(other => box.left < other.right && box.right > other.left &&
            box.top < other.bottom && box.bottom > other.top)) continue;
          occupied.push(box);
          label = lines.map((line, i) => `<text x="${x}" y="${top + 14 + i * lineHeight}" text-anchor="middle">${esc(line)}</text>`).join('');
          break;
        }
      }
      const controls = talent.name ? ` role="button" tabindex="0" aria-label="${esc(name)}"` : '';
      const iconRadius = radius - 3;
      const glyph = talent.name ? `<image class="talent-glyph" href="${iconPath(talentIcon(talent))}" x="${x - iconRadius}" y="${y - iconRadius}" width="${iconRadius * 2}" height="${iconRadius * 2}" aria-hidden="true"></image>` : '';
      html += `<g class="talent-node ${status}" data-talent="${talent.id}"${controls}><title>${esc(name)}</title><circle cx="${x}" cy="${y}" r="${radius}"></circle>${glyph}${label}</g>`;
    });
    svg.innerHTML = html;
    resizeTree();
    applyTalentSearch();
  }

  function applyTalentSearch() {
    const query = ($('#talentSearch').value || '').trim().toLowerCase();
    $$('#talentTree .talent-node').forEach(node => {
      node.classList.remove('hit', 'dim');
      if (!query) return;
      const talent = TALENTS.get(node.dataset.talent);
      const text = [talentName(talent), talentText(talent), talent.ability, talent.abilityText, ...(talent.bonuses || []).map(effectLabel)].join(' ').toLowerCase();
      node.classList.toggle('hit', text.includes(query));
      node.classList.toggle('dim', !text.includes(query));
    });
  }

  function renderTalentDetail() {
    const host = $('#talentDetail');
    const talent = TALENTS.get(state.selectedTalent);
    if (!talent || talent.pathIndex !== state.activePath) {
      host.innerHTML = `<div class="empty-detail"><strong>Selecione um talento</strong><p>Clique em um nó para ver custo, pré-requisitos e efeitos.</p>${state.clan && PATHS[state.activePath].id === 'clan' ? `<p>A árvore está vinculada ao clã <b>${esc(state.clan)}</b>.</p>` : ''}</div>`;
      return;
    }
    const isLearned = learnedSet().has(talent.id);
    const status = isLearned ? checkRemove(talent) : checkLearn(talent);
    const bonuses = (talent.bonuses || []).map(bonus => {
      const condition = PT.conditionText?.[bonus.conditionText] || bonus.conditionText;
      return `<li><b>${esc(bonus.display || '')}</b> ${esc(effectLabel(bonus))}${condition ? ` · ${esc(condition)}` : ''}</li>`;
    }).join('');
    const parents = (talent.parents || []).map(id => talentName(TALENTS.get(id) || { name: id })).join(' ou ');
    host.innerHTML = `<div class="talent-detail-heading">
      ${talent.name ? `<img src="${iconPath(talentIcon(talent))}" width="42" height="42" alt="">` : ''}
      <div><div class="detail-path">${esc(pathName(PATHS[talent.pathIndex]).toUpperCase())}</div><h2>${esc(talentName(talent))}</h2></div>
      </div>
      <div class="detail-chips"><span class="detail-chip">${talent.cost} pts</span><span class="detail-chip">Nível ${talent.level}</span>${talent.pathPointsNeeded ? `<span class="detail-chip">${talent.pathPointsNeeded} na árvore</span>` : ''}</div>
      ${talentText(talent) ? `<p>${esc(talentText(talent))}</p>` : ''}
      ${talent.ability ? `<p><strong>${esc(talent.ability)}</strong> ${esc(talent.abilityText)}</p>` : ''}
      ${talent.gift ? `<h3>JUTSU · RANK ${talent.gift.rank}</h3><p><strong>${esc(talent.gift.name)}</strong> · ${esc(talent.gift.kind)}</p>${talent.gift.text !== talentText(talent) ? `<p>${esc(talent.gift.text)}</p>` : ''}` : ''}
      ${hasPendingJutsu(talent) ? '<p class="detail-reason">Disponível para simular. A liberação do jutsu no jogo não foi confirmada.</p>' : ''}
      <h3>PRÉ-REQUISITOS</h3><p>${talent.isRoot ? 'Talento inicial' : esc(parents || 'Conexão anterior')}${talent.choice ? `<br>Escolha exclusiva: ${esc(talent.choice)}` : ''}</p>
      ${bonuses ? `<h3>EFEITOS</h3><ul>${bonuses}</ul>` : ''}
      ${renderTalentUnlock(talent, isLearned)}
      ${talent.name && (isLearned || status.ok) ? `<button class="talent-action ${isLearned ? 'remove' : ''}" data-single-talent ${status.ok ? '' : 'disabled'}>${isLearned ? 'Remover talento' : 'Aprender só este'}</button>` : ''}
      ${isLearned && status.reason ? `<p class="detail-reason">${esc(status.reason)}</p>` : ''}`;
  }

  function clanJutsus(clan) {
    return Object.entries(CLAN_TALENTS.variants[clan] || {})
      .filter(([, card]) => card.gift)
      .map(([id, card]) => ({ id, name: card.gift.name, gift: card.gift, level: card.level }))
      .sort((a, b) => a.level - b.level);
  }

  function renderClanCatalog() {
    $('#clanVillageTabs').innerHTML = Object.entries(VILLAGE_META).map(([key, [label]]) => `<button class="${catalogVillage === key ? 'active' : ''}" data-catalog-village="${key}">${label}</button>`).join('');
    $('#clanCatalog').innerHTML = DATA.villages[catalogVillage].map(clan => {
      const meta = clanMeta(clan); const meaning = PT.clanMeaning?.[meta.meaning] || meta.meaning; const description = PT.clanBlurb?.[meta.blurb] || meta.blurb;
      const jutsus = clanJutsus(clan).map(item => `<div class="clan-jutsu"><div class="slot">${SLOT_NAMES[item.id] || item.id}</div><div><strong>${esc(PT.clanJutsuName?.[item.name] || item.name)}</strong><p>${esc(PT.clanJutsuText?.[item.gift.text] || item.gift.text)}</p></div></div>`).join('');
      return `<article class="clan-card ${state.clan === clan ? 'selected' : ''}"><div class="clan-card-head"><div><h2>${esc(clan)}</h2><div class="meaning">${esc(meaning)}</div></div><div class="village-tag">${VILLAGE_META[catalogVillage][0].toUpperCase()}</div></div><p class="clan-description">${esc(description)}</p><div class="clan-jutsus">${jutsus}</div></article>`;
    }).join('');
  }

  function savedBuilds() { try { return JSON.parse(localStorage.getItem('nin.build.forge.saved') || '{}'); } catch (_) { return {}; } }
  function renderSavedBuilds() { const select = $('#savedBuilds'); const current = select.value; select.innerHTML = '<option value="">Builds salvas</option>' + Object.keys(savedBuilds()).sort().map(name => `<option value="${esc(name)}">${esc(name)}</option>`).join(''); if (savedBuilds()[current]) select.value = current; }
  function setClan(clan) {
    if (state.clan === clan) return;
    state.clan = clan;
    state.learned = state.learned.filter(id => TALENTS.get(id).pathId !== 'clan');
    state.activePath = clan ? CLAN_PATH_INDEX : 0;
    state.selectedTalent = '';
    $('#treeScroll').scrollLeft = 0;
  }

  document.addEventListener('click', event => {
    const village = event.target.closest('[data-village]');
    if (village && state.village !== village.dataset.village) {
      state.village = village.dataset.village;
      setClan('');
      catalogVillage = state.village;
      renderAll();
      return;
    }
    const clan = event.target.closest('[data-clan]');
    if (clan) { setClan(clan.dataset.clan); renderAll(); return; }
    const mastery = event.target.closest('[data-mastery]');
    if (mastery) { const value = mastery.dataset.mastery; state.masteries = state.masteries.includes(value) ? state.masteries.filter(item => item !== value) : [...state.masteries, value].slice(0, 2); renderAll(); return; }
    const technique = event.target.closest('[data-mastery-buff]');
    if (technique) {
      const id = technique.dataset.masteryBuff;
      if (!masteryBuffAvailable(id)) return;
      if (state.masteryBuffs.includes(id)) {
        state.masteryBuffs = state.masteryBuffs.filter(key => key !== id);
      } else {
        if (MASTERY_BUFFS[id].attackBase) {
          state.masteryBuffs = state.masteryBuffs.filter(key => !MASTERY_BUFFS[key].attackBase);
          state.weapon = '';
        }
        state.masteryBuffs.push(id);
      }
      renderAll();
      $(`[data-mastery-buff="${id}"]`)?.focus({ preventScroll: true });
      return;
    }
    const unlock = event.target.closest('[data-unlock-path]');
    if (unlock) {
      const target = TALENTS.get(unlock.dataset.unlockPath);
      if (!target || target.id !== state.selectedTalent || target.pathIndex !== state.activePath) return;
      const plan = planTalentUnlock(target);
      if (!plan || plan.reason || !plan.added.length) return;
      state.learned = plan.learned;
      renderAll();
      $('#talentDetail [data-single-talent]')?.focus({ preventScroll: true });
      toast(`Caminho aprendido · ${plan.cost} pontos gastos.`);
      return;
    }
    const stat = event.target.closest('[data-stat]');
    if (stat) { const key = stat.dataset.stat; updateAttribute(key, state.stats[key] + Number(stat.dataset.delta)); return; }
    const path = event.target.closest('[data-path]');
    if (path) { state.activePath = Number(path.dataset.path); state.selectedTalent = ''; renderPathTabs(); renderTalentTree(); renderTalentDetail(); persist(); return; }
    const node = event.target.closest('[data-talent]');
    if (node) { state.selectedTalent = node.dataset.talent; renderTalentTree(); renderTalentDetail(); persist(); return; }
    const catalog = event.target.closest('[data-catalog-village]');
    if (catalog) { catalogVillage = catalog.dataset.catalogVillage; renderClanCatalog(); return; }
    if (event.target.closest('[data-single-talent]')) {
      const talent = TALENTS.get(state.selectedTalent); const isLearned = learnedSet().has(talent.id); const status = isLearned ? checkRemove(talent) : checkLearn(talent);
      if (!status.ok) return toast(status.reason);
      state.learned = isLearned ? state.learned.filter(id => id !== talent.id) : [...state.learned, talent.id];
      renderAll();
    }
  });

  $('#characterName').addEventListener('input', event => { state.name = event.target.value || 'Meu Ninja'; $('#heroBuildName').textContent = state.name; persist(); });
  $('#attributeList').addEventListener('focusout', ({ target }) => {
    const key = target.dataset.statValue;
    if (Object.hasOwn(ATTRS, key) && target.value !== String(state.stats[key])) updateAttribute(key, target.value);
  });
  $('#attributeList').addEventListener('keydown', ({ target, key }) => {
    if (key === 'Enter' && Object.hasOwn(ATTRS, target.dataset.statValue)) target.blur();
  });
  $('#talentTree').addEventListener('keydown', event => {
    const node = event.target.closest('[data-talent][tabindex]');
    if (!node || !['Enter', ' '].includes(event.key)) return;
    event.preventDefault();
    state.selectedTalent = node.dataset.talent;
    renderTalentDetail();
    persist();
  });
  $('#damageTarget').addEventListener('change', event => { state.damageTarget = event.target.value; renderAll(); });
  $('#weaponGroup').addEventListener('change', ({ target }) => {
    state.weaponGroup = target.value;
    state.weapon = '';
    renderAll();
  });
  $('#weaponModel').addEventListener('change', ({ target }) => {
    state.weapon = target.value;
    renderAll();
  });
  $('#ringSlots').addEventListener('input', ({ target }) => {
    const { ring, slot, field } = target.dataset;
    if (!field) return;
    state.rings[ring][slot] = sanitizeRingSlot({ ...state.rings[ring][slot], [field]: target.value });
    renderAll();
  });
  $('#ringSlots').addEventListener('focusout', ({ target }) => {
    const { ring, slot, field } = target.dataset;
    if (field === 'value') target.value = state.rings[ring][slot].value || '';
  });
  $('#combatTime').addEventListener('change', event => { state.combatTime = event.target.value; renderAll(); });
  $('#previousMastery').addEventListener('change', event => { state.lastMastery = event.target.value; renderAll(); });
  $('#damageFlags').addEventListener('change', ({ target }) => {
    const flag = target.dataset.damageFlag;
    if (!Object.hasOwn(DAMAGE_FLAGS, flag)) return;
    const flags = new Set(state.damageFlags);
    if (target.checked) flags.add(flag);
    else flags.delete(flag);
    state.damageFlags = [...flags];
    renderAll();
    $(`[data-damage-flag="${flag}"]`)?.focus({ preventScroll: true });
  });
  for (const id of DAMAGE_BASES) {
    $(`#baseDamage-${id}`).addEventListener('input', ({ target }) => {
      const base = Number(target.value);
      if (Number.isFinite(base) && base > 0) state.damageBases[id] = base;
      else delete state.damageBases[id];
      renderAll();
    });
  }
  const setLevel = value => { state.level = clamp(Math.trunc(Number(value) || 1), 1, MAX_LEVEL); renderAll(); };
  $('#guildBuff').addEventListener('input', event => {
    state.guildBuff = clamp(Math.trunc(Number(event.target.value) || 0), 0, 10);
    renderAll();
  });
  $('#level').addEventListener('change', event => setLevel(event.target.value));
  $('#levelRange').addEventListener('input', event => setLevel(event.target.value));
  $('#resetAttributes').addEventListener('click', () => { state.stats = structuredClone(initialState.stats); renderAll(); toast('Atributos redistribuídos.'); });
  $('#resetTalents').addEventListener('click', () => { if (!confirm('Remover todos os talentos aprendidos?')) return; state.learned = []; state.selectedTalent = ''; renderAll(); });
  $('#talentSearch').addEventListener('input', applyTalentSearch);
  $('#saveBuild').addEventListener('click', () => { const name = prompt('Nome para salvar esta build:', state.name || 'Minha build'); if (!name) return; const builds = savedBuilds(); builds[name] = state; localStorage.setItem('nin.build.forge.saved', JSON.stringify(builds)); renderSavedBuilds(); toast('Build salva no navegador.'); });
  $('#savedBuilds').addEventListener('change', event => { const saved = savedBuilds()[event.target.value]; if (!saved) return; state = sanitizeState(saved); renderAll(); toast('Build carregada.'); });
  $('#shareBuild').addEventListener('click', async () => { const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(state)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); const url = `${location.href.split('#')[0]}#b=${encoded}`; try { await navigator.clipboard.writeText(url); toast('Link da build copiado.'); } catch (_) { prompt('Copie o link da build:', url); } });

  let drag = null;
  $('#treeScroll').addEventListener('scroll', syncTreePan);
  $('#treePan').addEventListener('input', event => { $('#treeScroll').scrollLeft = Number(event.target.value); });
  $('#treeZoomOut').addEventListener('click', () => setTreeZoom(treeZoom / 1.25));
  $('#treeZoomIn').addEventListener('click', () => setTreeZoom(treeZoom * 1.25));
  $('#treeFit').addEventListener('click', () => {
    const host = $('#treeScroll');
    setTreeZoom(Math.min(1, (host.clientWidth - 4) / treeWidth, (host.clientHeight - 4) / treeHeight), true);
  });
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(syncTreePan).observe($('#treeScroll'));
  $('#treeScroll').addEventListener('pointerdown', event => { if (event.target.closest('.talent-node')) return; const host = $('#treeScroll'); drag = { x: event.clientX, y: event.clientY, left: host.scrollLeft, top: host.scrollTop }; host.setPointerCapture(event.pointerId); });
  $('#treeScroll').addEventListener('pointermove', event => { if (!drag) return; const host = $('#treeScroll'); host.scrollLeft = drag.left - (event.clientX - drag.x); host.scrollTop = drag.top - (event.clientY - drag.y); });
  $('#treeScroll').addEventListener('pointerup', () => { drag = null; });
  $('#treeScroll').addEventListener('pointercancel', () => { drag = null; });

  renderAll();
})();
