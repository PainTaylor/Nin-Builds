(() => {
  'use strict';
  const DATA = window.NIN_DATA;
  const GUIDE = window.NIN_GUIDE;
  const TALENT_ICONS = window.NIN_TALENT_ICONS;
  const WEAPONS = new Map(GUIDE.weapons.map(weapon => [weapon.name, weapon]));
  const RINGS = new Map(GUIDE.rings.map(ring => [ring.id, ring]));
  const APEX_STACKS = {
    meleeStacks: { id: 'cb.apex', effect: 'MeleeDamage', step: 200, max: 5 },
    jutsuStacks: { id: 'nj.apex', effect: 'JutsuDamage', step: 100, max: 10 }
  };
  const GENIUS = 'Gênio';
  const WEAPON_GROUPS = { Blunt: 'Contundentes', Fan: 'Leques', Fist: 'Punho e adagas', Pipe: 'Cachimbos', 'Seven Blades': 'Sete Espadas', Sword: 'Espadas' };
  // O NinForge usa Agilidade nestes modelos, independentemente da categoria.
  const AGILITY_WEAPONS = new Set(['Wooden Tonfa', 'Metal Tonfa', 'Blood Tonfa', 'Wooden Knuckle Blades', 'Metal Knuckle Blades', 'Blood Knuckle Blades', 'Demon Claws']);
  const RING_SLOTS = 5;
  const legacyNodes = new Map(DATA.tree.paths.flatMap(path => path.talents).map(node => [node.id, node]));
  const PATHS = GUIDE.paths;
  const PT = DATA.translations || {};
  const SLOT_NAMES = { 'clan.root': 'Técnica I', 'clan.a6': 'Técnica II', 'clan.a7': 'Escolha I', 'clan.a8': 'Escolha II', 'clan.a9': 'Técnica III', 'clan.cap': 'Secreta', 'clan.apex': 'Secreta II' };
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
  const CLAN_PATH_INDEX = PATHS.findIndex(path => path.id === 'clan');
  const ELEMENTS = new Set(['Fire', 'Wind', 'Lightning', 'Earth', 'Water']);
  const MAX_LEVEL = 75;
  const MAX_TALENT_LEVEL = 73;
  const MASTERY_LEVELS = { 10: 13, 15: 18, 20: 23, 25: 28, 30: 33, 35: 38, 60: 63, 70: 73 };
  const JUTSU_SLOTS = 15;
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
    pacifist: 'Sem acertar um inimigo nos últimos 8 s',
    outnumbered: 'Em desvantagem numérica', hidden: 'Em ocultação', mist: 'Na névoa',
    puppet: 'Marionete ativa', guardianSand: 'Areia protetora pronta', myHalf: 'Minha vida abaixo de 50%',
    seenJutsu: 'Jutsu observado', enemyCooldown: 'Jutsu do alvo em recarga', afterHit: 'Após acertar um golpe',
    healSelf: 'Cura em si mesmo'
  };
  const EXTRA_CONDITIONS = {
    outnumbered: 'Outnumbered', hidden: 'Hidden', mist: 'InMistOrRain', puppet: 'PuppetOut',
    guardianSand: 'GuardianSandReady', myHalf: 'BelowHalfHealth', seenJutsu: 'SeenJutsu',
    enemyCooldown: 'TargetJutsuCooling', afterHit: 'AfterHit'
  };
  const CONDITION_LABELS = {
    Alone: 'Sozinho, fora de duelos e eventos', Unaffiliated: 'Sem guilda, fora de duelos e eventos',
    LowHealth: DAMAGE_FLAGS.lowHealth, TargetControlled: DAMAGE_FLAGS.controlled, TargetBelow30: DAMAGE_FLAGS.below30,
    OnWaterOrInRain: DAMAGE_FLAGS.rain, TargetBelowHalf: DAMAGE_FLAGS.belowHalf, Night: 'À noite', Day: 'Durante o dia',
    Midday: 'Meio-dia', DuskOrNight: 'Entardecer ou noite', TargetBleeding: DAMAGE_FLAGS.bleeding,
    TargetHitByHiddenJutsu: DAMAGE_FLAGS.hiddenHit, TargetSeenCasting: DAMAGE_FLAGS.seenCast,
    WakingEye: DAMAGE_FLAGS.wakingEye, SummonOut: DAMAGE_FLAGS.summon, Teamless: DAMAGE_FLAGS.alone,
    Guildless: DAMAGE_FLAGS.guildless, Pacifist: DAMAGE_FLAGS.pacifist, TargetSlowed: DAMAGE_FLAGS.slowed,
    TargetFixedGaze: DAMAGE_FLAGS.fixedGaze, BoneBladeDrawn: DAMAGE_FLAGS.boneBlade,
    ...Object.fromEntries(Object.entries(EXTRA_CONDITIONS).map(([flag, condition]) => [condition, DAMAGE_FLAGS[flag]]))
  };
  const DAMAGE_BASES = ['weapon', 'charged', 'poison', 'summon'];
  const STAT_EFFECTS = { str: 'Strength', for: 'Fortitude', int: 'Intellect', agi: 'Agility', cha: 'Chakra' };
  const WEAPON_LABELS = { Level: 'Nível', 'Base Damage': 'Dano base', Range: 'Alcance', 'Attack Speed': 'Velocidade de ataque', Rarity: 'Raridade', 'Critical Rate': 'Chance crítica', Bonus: 'Efeito', 'Life Steal': 'Roubo de vida', 'Chakra Steal': 'Roubo de chakra' };
  const WEAPON_STAT_KEYS = new Map(Object.entries(STAT_EFFECTS).map(([key, name]) => [name.toLowerCase(), key]));
  // Referência de técnicas e escalas: NinForge.
  const MASTERY_BUFFS = {
    seal: { name: 'Cursed Seal', mastery: 'Medical', level: 38, stat: 'int', minimum: 65, note: '+25% nos atributos base' },
    medCorp: { name: 'Med Corp', mastery: 'Medical', note: '+10% no Chakra base' },
    scalpel: { name: 'Chakra Scalpel', mastery: 'Medical', level: 18, stat: 'cha', minimum: 35, attackBase: 46.25, note: 'Ataque básico escala com Chakra' },
    needle: { name: 'Pressure Point Needle', mastery: 'Taijutsu', level: 13, stat: 'str', minimum: 15, attackBase: 47.25, note: 'Ataque básico escala com Força' }
  };
  const formatDamage = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });
  PATHS.forEach((path, pathIndex) => path.talents.forEach(talent => {
    talent.pathIndex = pathIndex;
    TALENTS.set(talent.id, talent);
  }));

  const initialState = {
    name: 'Meu Ninja', level: MAX_LEVEL, village: '', clan: '', masteries: [], masteryBuffs: [],
    stats: { str: 5, for: 5, int: 5, agi: 5, cha: 5 }, learned: [], activePath: 0, selectedTalent: '',
    damageTarget: 'neutral', damageFlags: [], combatTime: '', lastMastery: '', damageBases: {}, clanTreeVersion: 3,
    weapon: '', weaponGroup: '',
    ringModels: ['', ''], ringVariants: ['', ''], meleeStacks: 0, jutsuStacks: 0,
    jutsuSlots: Array(JUTSU_SLOTS).fill(''),
    rings: Array.from({ length: 2 }, () => Array.from({ length: RING_SLOTS }, () => ({ stat: '', value: 0 })))
  };
  let state = loadInitial();
  let selectedJutsuSlot = 0;
  let jutsuChoices = new Map();
  let catalogVillage = state.village || 'Leaf';
  let treeZoom = .25;
  let treeNeedsFit = true;
  const TREE_SIZE = 4300;
  let treeCenter = { x: 0, y: 0 };
  let treeFrame = null;
  let treeRenderKey = '';
  const $ = selector => document.querySelector(selector);
  const $$ = selector => [...document.querySelectorAll(selector)];
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const talentName = talent => PT.talentName?.[talent.name] || talent.name || 'Conexão';
  const talentText = talent => PT.talentText?.[talent.text] || talent.text || '';
  const pathName = path => PT.pathName?.[path.name] || ({ Combat: 'Combate', Genjutsu: 'Genjutsu', Ninjutsu: 'Ninjutsu', Sensory: 'Sensorial', Utility: 'Utilidade', Clan: 'Clã', Sage: 'Sábio', Support: 'Suporte' }[path.name] || path.name);
  const iconPath = id => `assets/talents/${id}.png`;
  const existingIcons = new Set([...(GUIDE.talentIconIds || []), ...Object.values(TALENT_ICONS.groups), ...Object.values(TALENT_ICONS.nodes), ...Object.values(TALENT_ICONS.variants).flatMap(Object.values)]);
  const pathIcon = path => path.id === 'clan'
    ? TALENT_ICONS.variants[state.clan]?.['clan.root'] ?? TALENT_ICONS.groups.clan
    : TALENT_ICONS.groups[path.id];
  const talentIcon = talent => existingIcons.has(talent.icon) ? talent.icon : (talent.pathId === 'clan'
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
    next.clan = next.village && (value.clan === GENIUS || DATA.villages[next.village].includes(value.clan)) ? value.clan : '';
    next.masteries = Array.isArray(value.masteries) ? value.masteries.filter(item => DATA.masteries.includes(item)).slice(0, 2) : [];
    const equipped = new Set();
    if (Array.isArray(value.jutsuSlots)) {
      next.jutsuSlots = next.jutsuSlots.map((_, index) => {
        const id = value.jutsuSlots[index];
        if (typeof id !== 'string' || !/^[a-z0-9:._-]{1,100}$/.test(id) || equipped.has(id)) return '';
        equipped.add(id);
        return id;
      });
    }
    next.masteryBuffs = Array.isArray(value.masteryBuffs)
      ? [...new Set(value.masteryBuffs.filter(id => Object.hasOwn(MASTERY_BUFFS, id)))]
      : [];
    Object.keys(next.stats).forEach(key => next.stats[key] = clamp(Math.trunc(Number(value.stats?.[key]) || 5), 5, 350));
    if (Number(value.level) > MAX_LEVEL) {
      let excess = Object.values(next.stats).reduce((sum, stat) => sum + stat - 5, 0) - attributeBudget(MAX_LEVEL);
      for (const key of Object.keys(next.stats).sort((a, b) => next.stats[b] - next.stats[a])) {
        if (excess <= 0) break;
        const refund = Math.min(excess, next.stats[key] - 5);
        next.stats[key] -= refund;
        excess -= refund;
      }
    }
    next.masteryBuffs = next.masteryBuffs.filter(id => masteryBuffAvailable(id, next));
    next.ringModels = next.ringModels.map((_, i) => RINGS.has(value.ringModels?.[i]) ? value.ringModels[i] : '');
    next.ringVariants = next.ringModels.map((id, i) => {
      const variants = RINGS.get(id)?.variants || [];
      return (variants.find(v => v.id === value.ringVariants?.[i]) || variants[0])?.id || '';
    });
    for (const [key, { max }] of Object.entries(APEX_STACKS)) next[key] = clamp(Math.trunc(Number(value[key]) || 0), 0, max);
    if (next.masteryBuffs.includes('scalpel')) next.masteryBuffs = next.masteryBuffs.filter(id => id !== 'needle');
    next.weapon = WEAPONS.has(value.weapon) ? value.weapon : '';
    next.weaponGroup = WEAPONS.get(next.weapon)?.group || (Object.hasOwn(WEAPON_GROUPS, value.weaponGroup) ? value.weaponGroup : '');
    if (next.masteryBuffs.some(id => MASTERY_BUFFS[id].attackBase)) next.weapon = '';
    next.rings = next.rings.map((_, ring) => Array.from({ length: RING_SLOTS }, (_, slot) => sanitizeRingSlot(value.rings?.[ring]?.[slot])));
    next.learned = Array.isArray(value.learned) ? [...new Set(value.learned.filter(id => TALENTS.has(id)))] : [];
    next.activePath = clamp(Number(value.activePath) || 0, 0, PATHS.length - 1);
    if (next.clan === GENIUS && next.activePath === CLAN_PATH_INDEX) next.activePath = 0;
    next.selectedTalent = TALENTS.has(value.selectedTalent) ? value.selectedTalent : '';
    next.damageTarget = ['player', 'npc'].includes(value.damageTarget) ? value.damageTarget : 'neutral';
    next.damageFlags = Array.isArray(value.damageFlags)
      ? [...new Set(value.damageFlags.filter(flag => Object.hasOwn(DAMAGE_FLAGS, flag)))] : [];
    next.combatTime = ['midday', 'day', 'dusk', 'night'].includes(value.combatTime) ? value.combatTime : '';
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
    const bands = [[1, 50, 5], [50, 60, 4], [60, 70, 3], [70, MAX_LEVEL, 2]];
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

  function talentTotal() { return GUIDE.pointsByLevel[state.level]; }
  function talentSpent(learned = state.learned) { return learned.reduce((sum, id) => sum + (TALENTS.get(id)?.cost || 0), 0); }
  function spentInPath(pathId, except = '', learned = state.learned) { return learned.reduce((sum, id) => { const talent = TALENTS.get(id); return sum + (id !== except && talent?.pathId === pathId ? talent.cost : 0); }, 0); }

  function loadClanTree() {
    const variants = { ...GUIDE.villageVariants[state.village], ...GUIDE.clanVariants[state.clan] };
    if (state.clan === GENIUS) {
      const genius = GUIDE.geniusVariants.filter(node => !node.village || node.village === state.village);
      for (const node of genius) {
        const first = state.learned.find(id => genius.some(n => n.id === id && n.exclusiveJutsu &&
          n.pathId === node.pathId && n.village === node.village));
        if (!node.exclusiveJutsu || !first || first === node.id) variants[node.id] = node;
      }
    }
    for (const [pathIndex, path] of PATHS.entries()) {
      for (const slot of path.talents) {
        const node = variants[slot.id] || slot;
        const legacy = legacyNodes.get(slot.id);
        TALENTS.set(slot.id, { ...node, pathIndex,
          text: legacy?.name === node.name ? legacy.text : '',
          abilityText: legacy?.ability === node.ability ? legacy?.abilityText : '' });
      }
    }
  }

  function renderAll() {
    loadClanTree();
    state.learned = state.learned.filter(id => TALENTS.get(id)?.level <= MAX_TALENT_LEVEL);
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
      }).join('') + `<button class="choice-card ${state.clan === GENIUS ? 'active' : ''}" data-clan="${GENIUS}"><strong>Gênio</strong><small>Sem clã</small></button>`;
    }
    $('#masteryOptions').innerHTML = DATA.masteries.map(mastery => `<button class="mastery-chip ${state.masteries.includes(mastery) ? 'active' : ''}" data-mastery="${esc(mastery)}" ${state.masteries.length >= 2 && !state.masteries.includes(mastery) ? 'disabled' : ''}>${esc(mastery)}</button>`).join('');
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
    if (weapon.model) {
      const { attributes, scaling, fallbackStat, fan } = weapon.model;
      if (attributes.length && scaling) {
        const stat = stats[attributes[0]];
        if (attributes.length === 1) return Math.max(0, Math.floor(base + stat * scaling + (fan ? (state.level - 70) * .1 : 0)));
        const average = Math.floor(attributes.reduce((sum, key) => sum + stats[key], 0) / attributes.length);
        return Math.max(0, Math.floor(base + average * scaling));
      }
      const rates = { str: [.23, .30], agi: [.40, .25], int: [.10, .25] };
      const [attributeRate, levelRate] = rates[fallbackStat];
      return Math.round(base + Math.max(0, stats[fallbackStat]) * attributeRate + state.level * levelRate);
    }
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
        .map(item => `<option value="${esc(item.name)}">${esc(item.ptName || item.name)}</option>`).join('');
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
      const models = '<option value="">Bônus manuais</option>' + GUIDE.rings
        .map(ring => `<option value="${esc(ring.id)}">${esc(ring.name)}</option>`).join('');
      rings.innerHTML = ['Alfa', 'Beta'].map((name, ring) => `<fieldset><legend>Anel ${name}</legend>
        <select class="text-input" id="ring-model-${ring}" data-ring="${ring}" data-field="model" aria-label="Modelo do anel ${name}">${models}</select>
        <select class="text-input" id="ring-variant-${ring}" data-ring="${ring}" data-field="variant" aria-label="Variante do anel ${name}"></select>
        <p class="damage-note" id="ring-summary-${ring}"></p>
        <div id="ring-custom-${ring}">
        ${Array.from({ length: RING_SLOTS }, (_, slot) => `<div class="ring-slot">
          <select class="text-input" id="ring-stat-${ring}-${slot}" data-ring="${ring}" data-slot="${slot}" data-field="stat" aria-label="Atributo ${slot + 1} do anel ${name}">${options}</select>
          <input class="text-input" type="number" step="1" placeholder="0" id="ring-value-${ring}-${slot}" data-ring="${ring}" data-slot="${slot}" data-field="value" aria-label="Valor ${slot + 1} do anel ${name}">
        </div>`).join('')}</div></fieldset>`).join('');
    }
    state.ringModels.forEach((id, i) => {
      const ring = RINGS.get(id);
      const variant = ring?.variants.find(item => item.id === state.ringVariants[i]);
      $(`#ring-model-${i}`).value = id;
      const selector = $(`#ring-variant-${i}`);
      if (selector.dataset.model !== id) {
        selector.dataset.model = id;
        selector.innerHTML = (ring?.variants || []).map(v => `<option value="${esc(v.id)}">${esc(v.name)}</option>`).join('');
      }
      selector.hidden = !ring;
      selector.value = state.ringVariants[i];
      $(`#ring-custom-${i}`).hidden = Boolean(ring);
      const requirement = variant?.level || ring?.level || 0;
      const summary = variant?.bonuses.map(b => `${b.value > 0 ? '+' : ''}${formatDamage.format(b.value)}${b.percent ? '%' : ''} ${ATTRS[b.stat][1]}`).join(' · ');
      $(`#ring-summary-${i}`).textContent = ring ? `Nv. ${requirement}${state.level < requirement ? ' pendente' : ''}${summary ? ` · ${summary}` : ''}` : '';
    });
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
    const model = weapon.model;
    const scale = model?.attributes.length && model.scaling
      ? `${model.attributes.map(stat => ATTRS[stat][1]).join(' / ')} × ${formatDamage.format(model.scaling)}`
      : model ? `${ATTRS[model.fallbackStat][1]} e nível` : weapon.group === 'Fan' ? 'STR × 0,18' : `${AGILITY_WEAPONS.has(weapon.name) ? 'AGI' : 'STR'} × 0,2`;
    const describe = ([key, value]) => {
      const stat = WEAPON_STAT_KEYS.get(key.toLowerCase());
      return `<span>${esc(ATTRS[stat]?.[0] || WEAPON_LABELS[key] || key)} ${esc(value)}</span>`;
    };
    return `<div class="gear-data">${attributes.join('')}</div>
      <div class="gear-data">${[...stats, ...Object.entries(weapon.buffs || {})].map(describe).join('')}<span>Escala estimada · ${scale}</span></div>`;
  }

  function effectiveStats(bonuses, weapon) {
    const ringBonuses = { str: 0, for: 0, int: 0, agi: 0, cha: 0 };
    state.rings.forEach((manual, i) => {
      const variant = RINGS.get(state.ringModels[i])?.variants.find(v => v.id === state.ringVariants[i]);
      for (const { stat, value, percent } of variant?.bonuses || manual) {
        if (stat) ringBonuses[stat] += percent ? Math.floor(state.stats[stat] * value / 100) : value;
      }
    });
    const weaponBuffs = new Map(Object.entries(weapon?.buffs || {}).map(([key, value]) => [key.toLowerCase(), String(value)]));
    return Object.fromEntries(Object.entries(state.stats).map(([key, base]) => {
      const seal = state.masteryBuffs.includes('seal') ? Math.floor(base * .25) : 0;
      const medCorp = key === 'cha' && state.masteryBuffs.includes('medCorp') ? Math.floor(base * .10) : 0;
      const talentRate = (bonuses.get(STAT_EFFECTS[key]) || 0) + (bonuses.get('AllStats') || 0) +
        (['str', 'int', 'agi'].includes(key) ? bonuses.get('StrengthIntellectAgility') || 0 : 0);
      const buff = weaponBuffs.get(STAT_EFFECTS[key].toLowerCase()) || '0';
      const amount = Number.parseFloat(buff);
      const equipment = buff.endsWith('%') ? Math.floor(base * amount / 100) : amount;
      const total = base + seal + medCorp + ringBonuses[key] + equipment;
      return [key, Math.max(0, Math.floor(total * (10000 + talentRate) / 10000))];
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
    addWhen(active.has('guildless'), 'Guildless');
    addWhen(conditions.has('Guildless') && !active.has('duel'), 'Unaffiliated');
    addWhen(state.combatTime === 'day' || state.combatTime === 'midday', 'Day');
    addWhen(state.combatTime === 'midday', 'Midday');
    addWhen(state.combatTime === 'night', 'Night');
    addWhen(['dusk', 'night'].includes(state.combatTime), 'DuskOrNight');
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
    for (const [flag, condition] of Object.entries(EXTRA_CONDITIONS)) addWhen(active.has(flag), condition);
    addWhen(active.has('lowHealth'), 'BelowHalfHealth');
    addWhen(active.has('rain'), 'InMistOrRain');
    return conditions;
  }

  function activeBonuses() {
    const conditions = combatConditions();
    const totals = new Map();
    for (const id of state.learned) {
      const talent = TALENTS.get(id);
      if (!talent || !pathUnlocked(PATHS[talent.pathIndex]) || state.level < talent.level || blockedForRelease(talent)) continue;
      for (const bonus of talent.bonuses || []) {
        if (!conditions.has(bonus.condition || 'None') ||
          ((!bonus.condition || bonus.condition === 'None') && bonus.conditionText)) continue;
        totals.set(bonus.effect, (totals.get(bonus.effect) || 0) + bonus.value);
      }
    }
    for (const [key, { id, effect, step }] of Object.entries(APEX_STACKS)) {
      const node = TALENTS.get(id);
      if (node && state.learned.includes(id) && state.level >= node.level && pathUnlocked(PATHS[node.pathIndex])) {
        totals.set(effect, (totals.get(effect) || 0) + state[key] * step);
      }
    }
    return totals;
  }

  function applyBonuses(base, bonuses, effects, damage = false) {
    const selectedEffects = new Set(effects);
    if (damage) {
      const hasFlag = flag => state.damageFlags.includes(flag);
      if (state.damageTarget === 'player') {
        selectedEffects.add('PlayerDamage');
        if (hasFlag('illusion')) selectedEffects.add('IllusionTargetDamage');
        if (hasFlag('hiddenTarget')) selectedEffects.add('HiddenTargetDamage');
      }
      if (state.damageTarget === 'npc') selectedEffects.add('DamageToNpcs');
      if (hasFlag('firstHit')) selectedEffects.add('DamageOutOfHiding');
      if (hasFlag('ownPoison')) selectedEffects.add('PoisonedTargetDamage');
    }
    const total = [...selectedEffects].reduce((sum, effect) => sum + (bonuses.get(effect) || 0), 0);
    return { amount: base * (1 + total / 10000), percent: total / 100 };
  }

  function jutsuDamageEffects(mastery, stat) {
    const effects = ['JutsuDamage', 'AllDamage'];
    if (ELEMENTS.has(mastery)) effects.push('ElementalJutsuDamage', 'MasteredNatureDamage', `${mastery}JutsuDamage`);
    if (mastery === 'Taijutsu') effects.push('TaijutsuDamage');
    if (mastery === 'Weapon Master') effects.push('WeaponDamage');
    if (mastery === 'Medical' && stat === 'int') effects.push('MedicalJutsuDamage');
    if (state.masteries.includes(mastery) && state.masteries.includes(state.lastMastery) && state.lastMastery !== mastery) effects.push('MasterySwitchDamage');
    return effects;
  }

  function renderDamageScenario() {
    $('#damageFlags').innerHTML = Object.entries(DAMAGE_FLAGS).map(([id, label]) =>
      `<label><input type="checkbox" data-damage-flag="${id}" ${state.damageFlags.includes(id) ? 'checked' : ''}> ${label}</label>`).join('');
    $('#combatTime').value = state.combatTime;
    for (const [key, { id }] of Object.entries(APEX_STACKS)) {
      $(`#${key}Row`).hidden = !state.learned.includes(id);
      $(`#${key}`).value = state[key];
    }
    $('#previousMastery').innerHTML = '<option value="">Nenhum recente</option>' + state.masteries.map(mastery =>
      `<option value="${esc(mastery)}">${esc(mastery)}</option>`).join('');
    $('#previousMastery').value = state.lastMastery;
    for (const id of DAMAGE_BASES) {
      const input = $(`#baseDamage-${id}`);
      if (document.activeElement !== input) input.value = state.damageBases[id] || '';
    }
  }

  function renderSpecialDamage(bonuses, auto, meleeEffects, weapon) {
    const melee = meleeEffects.includes('MeleeDamage');
    const criticalScale = 1.25 + (melee ? (bonuses.get('MeleeCriticalDamage') || 0) / 10000 : 0);
    const criticalAuto = applyBonuses(auto * criticalScale, bonuses, meleeEffects, true).amount;
    $('#criticalAutoValue').textContent = formatDamage.format(criticalAuto);
    $('#criticalScale').textContent = `${formatDamage.format(criticalScale)}× o golpe normal`;
    const weaponChance = Number.parseFloat(weapon?.buffs?.['Critical Rate']) || 0;
    const chance = (melee ? Math.floor(((bonuses.get('MeleeCriticalChance') || 0) + (bonuses.get('CriticalChance') || 0)) / 100) : 0) + weaponChance;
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
    const show = (id, base, effects, damage) => {
      $(id).textContent = formatDamage.format(applyBonuses(base, bonuses, effects, damage).amount);
    };
    $('#damageTarget').value = state.damageTarget;
    $('#autoTechnique').textContent = weapon?.name || technique?.name || 'desarmado';
    $('#manualWeaponDamage').hidden = Boolean(weapon);
    show('#hpValue', hp, ['MaxHealth']);
    show('#chakraValue', chakra, ['MaxChakra']);
    const meleeEffects = weapon?.model?.projectile ? ['AllDamage'] : ['MeleeDamage', 'AllDamage'];
    if (weapon) meleeEffects.push('WeaponDamage');
    else if (technique?.name !== 'Chakra Scalpel') meleeEffects.push('TaijutsuDamage');
    show('#autoValue', auto, meleeEffects, true);
    const thrownEffects = ['NinjaToolDamage'];
    $('#toolGrid').innerHTML = GUIDE.tools.map(tool => {
      const stat = tool.attributes.length === 1 ? tool.attributes[0] : '';
      const formula = stat ? `${tool.base} + ${ATTRS[stat][1]} × ${formatDamage.format(tool.scaling)}` : `${tool.base} base · escala conjunta não confirmada`;
      const value = applyBonuses(tool.base + (stat ? Math.floor(stats[stat] * tool.scaling) : 0), bonuses, thrownEffects, true);
      return `<article><span>${esc(tool.ptName || tool.name)}</span><strong id="${esc(tool.name.toLowerCase().replaceAll(' ', '-'))}Value">${formatDamage.format(value.amount)}</strong><small>${state.level < tool.level ? `Nv. ${tool.level} · ` : ''}${formula}</small></article>`;
    }).join('');
    const origin = state.village ? `<strong>${VILLAGE_META[state.village][0]}</strong>${state.clan ? ` · ${esc(state.clan)}` : ' · escolha um clã'}` : '<strong>Origem pendente</strong> · escolha uma vila';
    const mastery = state.masteries.length ? state.masteries.join(' + ') : 'Escolha suas maestrias';
    const hidden = bonuses.get('HiddenJutsuDamage') / 100 || 0;
    const clanDamage = state.clan && hidden ? `<br>Jutsus ocultos: ${hidden > 0 ? '+' : ''}${formatDamage.format(hidden)}% de dano` : '';
    $('#originSummary').innerHTML = `${origin}<br>${esc(mastery)}${clanDamage}`;
    renderSpecialDamage(bonuses, auto, meleeEffects, weapon);
  }

  function jutsuCosts(jutsu, bonuses, mastery, hidden) {
    const elemental = ELEMENTS.has(mastery);
    const suffix = { Medical: 'Medical', Taijutsu: 'Taijutsu', 'Weapon Master': 'Weapon', Wind: 'Wind' }[mastery];
    const pairs = [
      ['chakra', 'CHK', ['ChakraCost', suffix && `${suffix}ChakraCost`, elemental && 'ElementalChakraCost', hidden && 'HiddenJutsuChakraCost',
        jutsu.id === 'jutsu-body-flicker-technique' && 'BodyFlickerChakraCost']],
      ['cooldown', 's recarga', ['JutsuCooldown', suffix && `${suffix}Cooldown`,
        jutsu.id === 'jutsu-substitution-technique' && 'SubstitutionCooldown']],
      ['cast', 's conjuração', ['CastSpeed', suffix && `${suffix}CastSpeed`, elemental && 'ElementalCastSpeed']]
    ];
    return pairs.filter(([key]) => Number.isFinite(jutsu[key])).map(([key, unit, effects]) => {
      const limit = key === 'cooldown' && jutsu.id === 'jutsu-substitution-technique' ? 1000 : 5000;
      const cut = clamp(effects.reduce((sum, effect) => sum + (bonuses.get(effect) || 0), 0), 0, limit);
      const adjusted = jutsu[key] * (10000 - cut) / 10000;
      return `${formatDamage.format(key === 'chakra' ? Math.floor(adjusted) : adjusted)} ${unit}`;
    }).join(' · ');
  }

  function jutsuTiming(jutsu) {
    return [[jutsu.duration, 's de duração'], [jutsu.interval, 's entre pulsos'], [jutsu.rangeTiles, 'tiles de alcance']]
      .filter(([value]) => Number.isFinite(value) && value > 0)
      .map(([value, unit]) => `${formatDamage.format(value)} ${unit}`).join(' · ');
  }

  const jutsuIcon = icon => icon ? `<img class="jutsu-icon" src="${esc(icon)}" width="28" height="28" alt="" loading="lazy">` : '';
  const jutsuDescription = ({ description }) => description ? `<p class="jutsu-description">${esc(description)}</p>` : '';
  const jutsuCapacity = () => clamp(12 + Math.floor((activeBonuses().get('ActiveJutsuSlots') || 0) / 100), 12, JUTSU_SLOTS);

  function renderJutsuLoadout() {
    state.jutsuSlots = state.jutsuSlots.map(id => jutsuChoices.has(id) ? id : '');
    const capacity = jutsuCapacity();
    if (selectedJutsuSlot >= capacity) selectedJutsuSlot = capacity - 1;
    const equipped = new Set(state.jutsuSlots.slice(0, capacity).filter(Boolean));
    $('#jutsuSlotCount').textContent = `${equipped.size} / ${capacity}`;
    $('#jutsuSlots').innerHTML = state.jutsuSlots.map((id, index) => {
      const entry = jutsuChoices.get(id);
      const label = index >= capacity ? 'Requer talento Repertório de Jutsus' : entry ? `${entry.name}${entry.unlocked ? '' : ' · requisito pendente'}` : 'Vazio';
      return `<button type="button" class="jutsu-slot ${entry && !entry.unlocked ? 'pending' : ''}" data-jutsu-slot="${index}" ${index >= capacity ? 'disabled' : ''}
        aria-pressed="${index === selectedJutsuSlot}" aria-label="Espaço ${index + 1} · ${esc(label)}"
        title="${esc(label)}"><span>${index + 1}</span>${jutsuIcon(entry?.icon) || `<strong>${esc(entry?.name || (index >= capacity ? 'Bloqueado' : '+'))}</strong>`}</button>`;
    }).join('');
    const selected = state.jutsuSlots[selectedJutsuSlot];
    const groups = new Map();
    for (const [id, entry] of jutsuChoices) {
      if (!entry.unlocked || equipped.has(id) && id !== selected) continue;
      if (!groups.has(entry.group)) groups.set(entry.group, []);
      groups.get(entry.group).push(`<button type="button" class="jutsu-choice" data-jutsu-choice="${esc(id)}" aria-label="${esc(entry.name)}" title="${esc(entry.name)}" aria-pressed="${id === selected}">${jutsuIcon(entry.icon) || esc(entry.name)}</button>`);
    }
    $('#jutsuPickerLabel').textContent = `Escolha um jutsu para o espaço ${selectedJutsuSlot + 1}`;
    $('#jutsuPicker').innerHTML = groups.size
      ? [...groups].map(([group, options]) => `<div class="jutsu-picker-group"><h3>${esc(group)}</h3><div class="jutsu-picker-icons">${options.join('')}</div></div>`).join('')
      : '<p class="damage-note">Nenhum outro jutsu disponível com esta build.</p>';
    $('#removeJutsuSlot').disabled = !selected;
    $('#equippedJutsuGrid').innerHTML = equipped.size
      ? state.jutsuSlots.slice(0, capacity).map((id, index) => {
        const entry = jutsuChoices.get(id);
        return entry ? `<div class="equipped-jutsu"><small>Espaço ${index + 1}</small>${entry.card}</div>` : '';
      }).join('')
      : '<p class="damage-note">Escolha um jutsu para ver suas estatísticas aqui.</p>';
  }

  function renderJutsus(bonuses, stats) {
    const host = $('#jutsuGrid');
    jutsuChoices = new Map();
    const jutsuGroups = ['Utility', ...new Set(state.masteries)];
    jutsuGroups.forEach(mastery => (GUIDE.jutsus[mastery] || []).forEach(jutsu => {
      const { kind, requirements, attributes, periodic } = jutsu;
      const stat = attributes[0] || requirements[0]?.stat || 'int';
      const abbr = ATTRS[stat][1];
      const requiredLevel = mastery === 'Utility' ? jutsu.levelReq : MASTERY_LEVELS[jutsu.levelReq] || jutsu.levelReq;
      const unlocked = state.level >= requiredLevel && requirements.every(req => state.stats[req.stat] >= req.value);
      const healing = kind === 'heal' || kind === 'revive';
      const revive = kind === 'revive';
      const transfer = kind === 'chakra';
      const utility = kind === 'utility';
      const hasScale = attributes.length === 1 && jutsu.scaling > 0;
      // Porcentagem de vida e chakra recuperados ao reviver, conforme a wiki comunitária.
      const base = revive ? 10 + stats.cha * .2 : jutsu.baseDamage + (hasScale ? Math.floor(stats[stat] * jutsu.scaling) : 0);
      const damage = kind === 'damage';
      const selfHeal = jutsu.selfEligible && state.damageFlags.includes('healSelf');
      const effects = healing ? ['HealingDone', selfHeal ? 'HealingOnSelf' : 'HealingOnOthers'] : [];
      if (periodic) effects.push('HealOverTime');
      if (revive) effects.push('RevivedVitals');
      if (damage) effects.push(...jutsuDamageEffects(mastery, stat));
      if (damage && ['jutsu-kunai-shadow-clone', 'jutsu-shuriken-barrage-technique', 'jutsu-double-kunai-attack'].includes(jutsu.id)) effects.push('NinjaToolDamage');
      const result = applyBonuses(base, bonuses, effects, damage);
      const talentBonus = result.percent ? ` · ${result.percent > 0 ? '+' : ''}${formatDamage.format(result.percent)}% dos talentos` : '';
      const metric = revive ? 'VIDA MÁX. DO ALIADO' : periodic ? 'CURA POR PULSO' : healing ? (selfHeal ? 'CURA PRÓPRIA' : 'CURA EM ALIADO')
        : transfer ? 'CHAKRA' : utility ? 'UTILIDADE' : kind === 'drain' ? 'DRENO DE CHAKRA' : 'DANO';
      const amount = revive ? `${formatDamage.format(clamp(result.amount, 0, 100))}%` : utility ? '—' : formatDamage.format(result.amount);
      const formula = revive
        ? `10% da vida máx. + ${abbr} × 0,2 p.p.${talentBonus} · ${formatDamage.format(clamp(applyBonuses(base, bonuses, ['RevivedVitals']).amount, 0, 100))}% do chakra máx. do aliado`
        : utility ? '' : `${jutsu.baseDamage} base${hasScale ? ` + ${abbr} × ${formatDamage.format(jutsu.scaling)}` : ''}${attributes.length > 1 ? ' · escala conjunta não confirmada' : ''}${talentBonus}`;
      const costs = jutsuCosts(jutsu, bonuses, mastery);
      const timing = jutsuTiming(jutsu);
      const lightningCrit = damage && mastery === 'Lightning' ? Math.floor((bonuses.get('LightningCriticalChance') || 0) / 100) : 0;
      const criticalNote = lightningCrit ? `Chance crítica de raio: +${lightningCrit} p.p. (talento específico)` : '';
      const card = `<article class="jutsu-card ${unlocked ? '' : 'locked'}">
        <div class="jutsu-title">${jutsuIcon(jutsu.icon)}<div><span class="mastery">${esc(mastery.toUpperCase())}</span><h3>${esc(jutsu.name)}</h3><div class="requirements" title="${esc(jutsu.ptName || '')}">Nv. ${requiredLevel}${requirements.map(req => ` · ${ATTRS[req.stat][1]} ${req.value}`).join('')}</div></div></div>
        <div class="jutsu-damage"><strong>${amount}</strong><small>${unlocked ? metric : 'BLOQUEADO'}</small></div>
        ${jutsuDescription(jutsu)}
        ${formula || costs || timing || criticalNote ? `<div class="jutsu-formula">${[formula, costs, timing, criticalNote].filter(Boolean).join('<br>')}</div>` : ''}
      </article>`;
      jutsuChoices.set(jutsu.id, { card, name: jutsu.ptName || jutsu.name, icon: jutsu.icon, unlocked,
        group: mastery === 'Utility' ? 'Básicos, utilidade e invocações' : mastery });
    }));
    const highestRanks = new Map();
    for (const id of state.learned) {
      const node = TALENTS.get(id);
      if (!node?.gift?.active || !pathUnlocked(PATHS[node.pathIndex]) || node.level > state.level) continue;
      const { family, rank } = node.gift;
      if (!highestRanks.has(family) || highestRanks.get(family).gift.rank < rank) highestRanks.set(family, node);
    }
    for (const node of highestRanks.values()) {
      const { gift } = node;
      const hidden = node.pathId === 'clan';
      const effects = hidden ? ['JutsuDamage', 'AllDamage', 'HiddenJutsuDamage'] : ['JutsuDamage', 'AllDamage'];
      const scale = gift.attributes.length === 1 || gift.sumAttributes
        ? Math.floor(gift.attributes.reduce((sum, key) => sum + stats[key], 0) * gift.scaling) : 0;
      const heals = (gift.healing || []).map(heal => {
        const result = applyBonuses(heal.percent, bonuses, ['HealingDone', heal.self ? 'HealingOnSelf' : 'HealingOnOthers', 'HealOverTime']);
        return `${formatDamage.format(result.amount)}% da vida máx. ${heal.self ? 'própria' : 'do aliado'} por pulso`;
      });
      const estimated = heals.length ? heals[0].split(' da vida')[0] : gift.baseDamage === null ? '—' : formatDamage.format(applyBonuses(gift.baseDamage + scale, bonuses, effects, true).amount);
      const card = `<article class="jutsu-card">
        <div class="jutsu-title">${jutsuIcon(gift.icon)}<div><span class="mastery">TALENTO</span><h3>${esc(gift.name)}</h3><div class="requirements">Grau ${gift.rank} · ${esc(talentName(node))}</div></div></div>
        <div class="jutsu-damage"><strong>${estimated}</strong><small>${heals.length ? 'CURA POR PULSO' : gift.baseDamage === null ? 'SEM ESTIMATIVA' : 'DANO ESTIMADO'}</small></div>
        ${jutsuDescription(gift)}
        <div class="jutsu-formula">${[...heals, jutsuCosts(gift, bonuses, '', hidden), jutsuTiming(gift)].filter(Boolean).join('<br>')}</div>
      </article>`;
      jutsuChoices.set(`talent:${gift.family}`, { card, name: PT.clanJutsuName?.[gift.name] || gift.name, icon: gift.icon, unlocked: true, group: 'Talentos ativos' });
    }
    host.innerHTML = [...jutsuChoices.values()].map(entry => entry.card).join('');
    renderJutsuLoadout();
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
    if (path.id === 'clan' && state.clan === GENIUS) return false;
    return state.level >= path.unlockLevel;
  }

  function renderPathTabs() {
    const host = $('#pathTabs');
    host.innerHTML = PATHS.map((path, index) => {
      if (path.id === 'clan' && state.clan === GENIUS) return '';
      const spent = spentInPath(path.id);
      const locked = !pathUnlocked(path);
      const label = path.id === 'clan' && state.clan ? `Clã: ${state.clan}` : pathName(path);
      return `<button class="path-tab ${index === state.activePath ? 'active' : ''} ${locked ? 'locked' : ''}" data-path="${index}" aria-pressed="${index === state.activePath}"><img class="path-icon" src="${iconPath(pathIcon(path))}" width="22" height="22" alt=""><b>${esc(label)}</b><span>${locked ? `Nv. ${path.unlockLevel}` : spent}</span></button>`;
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
    if (talent.level > MAX_TALENT_LEVEL) return { ok: false, reason: `Requer nível ${talent.level}. Talento de atualização posterior.` };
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
    if (target.level > MAX_TALENT_LEVEL) return checkLearn(target);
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
        .map(jutsu => TALENTS.get(jutsu.id))
        .filter(node => !node.choice || node.id === target.id || state.learned.includes(node.id));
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

  function treeViewport() {
    const host = $('#treeScroll');
    return { width: host.clientWidth || TREE_SIZE * treeZoom, height: host.clientHeight || TREE_SIZE * treeZoom };
  }

  function clampTreeCenter() {
    const { width, height } = treeViewport();
    const limitX = Math.max(0, (TREE_SIZE - width / treeZoom) / 2);
    const limitY = Math.max(0, (TREE_SIZE - height / treeZoom) / 2);
    treeCenter.x = clamp(treeCenter.x, -limitX, limitX);
    treeCenter.y = clamp(treeCenter.y, -limitY, limitY);
    return limitX;
  }

  function resizeTree() {
    const svg = $('#talentTree');
    const { width, height } = treeViewport();
    const limitX = clampTreeCenter();
    const viewWidth = width / treeZoom, viewHeight = height / treeZoom;
    svg.setAttribute('viewBox', `${treeCenter.x - viewWidth / 2} ${treeCenter.y - viewHeight / 2} ${viewWidth} ${viewHeight}`);
    const overview = treeZoom < .55 ? 'true' : 'false';
    if (svg.dataset.overview !== overview) svg.dataset.overview = overview;
    const compact = treeZoom < .28 ? 'true' : 'false';
    if (svg.dataset.compact !== compact) svg.dataset.compact = compact;
    const zoomLabel = `${Math.round(treeZoom * 100)}%`;
    if ($('#treeZoomValue').textContent !== zoomLabel) {
      svg.style.setProperty('--wheel-zoom', treeZoom);
      $('#treeZoomValue').textContent = zoomLabel;
      $('#treeZoomOut').disabled = treeZoom <= .05;
      $('#treeZoomIn').disabled = treeZoom >= 2;
    }
    const pan = $('#treePan');
    pan.max = Math.round(limitX * 2);
    pan.value = Math.round(treeCenter.x + limitX);
    pan.disabled = limitX === 0;
  }

  function scheduleTreeResize() {
    if (treeFrame !== null) return;
    treeFrame = requestAnimationFrame(() => {
      treeFrame = null;
      resizeTree();
    });
  }

  function setTreeZoom(next, anchor = null) {
    const before = treeZoom;
    treeZoom = clamp(next, .05, 2);
    if (anchor) {
      treeCenter.x += anchor.x * (1 / before - 1 / treeZoom);
      treeCenter.y += anchor.y * (1 / before - 1 / treeZoom);
    }
    clampTreeCenter();
    scheduleTreeResize();
  }

  function fitTree() {
    const { width, height } = treeViewport();
    treeCenter = { x: 0, y: 0 };
    treeNeedsFit = false;
    setTreeZoom(Math.min(1, (width - 4) / TREE_SIZE, (height - 4) / TREE_SIZE));
  }

  function highlightSelectedTalent() {
    $$('#talentTree .selected-talent').forEach(node => node.classList.remove('selected-talent'));
    if (state.selectedTalent) $(`#talentTree [data-talent="${state.selectedTalent}"]`)?.classList.add('selected-talent');
  }

  const wheelColors = ['#f59a78', '#c7a5ed', '#76bde8', '#61d4c5', '#e8c46c', '#f1d3a0', '#b3d39a', '#abc8fa'];
  const pathAngle = index => -Math.PI / 2 + index * Math.PI / 4;
  const polar = (radius, angle) => ({ x: radius * Math.cos(angle), y: radius * Math.sin(angle) });
  function focusTalentPath(index) {
    treeCenter = polar(1050, pathAngle(index));
    setTreeZoom(.68);
  }

  function renderTalentTree() {
    const path = PATHS[state.activePath];
    const svg = $('#talentTree');
    $('#activePathName').textContent = path.id === 'clan' && state.clan ? `Clã ${state.clan}` : pathName(path);
    const count = path.talents.filter(slot => TALENTS.get(slot.id)?.name).length;
    $('#activePathMeta').textContent = `${count} talentos · abre no nível ${path.unlockLevel}`;
    const renderKey = JSON.stringify([state.village, state.clan, state.level, state.learned]);
    if (renderKey === treeRenderKey) {
      highlightSelectedTalent();
      return;
    }
    treeRenderKey = renderKey;
    const radii = { Apex: 22, Capstone: 20, Grand: 18, Major: 16 };
    const visiblePaths = PATHS.map((branch, index) => ({ branch, index }))
      .filter(({ branch }) => branch.id !== 'clan' || state.clan !== GENIUS);
    const nodes = visiblePaths.flatMap(({ branch, index }) => {
      const talents = branch.talents.map(slot => TALENTS.get(slot.id));
      const minX = Math.min(...talents.map(talent => talent.x));
      const maxY = Math.max(1, ...talents.map(talent => Math.abs(talent.y)));
      return talents.map(talent => {
        const distance = 225 + (talent.x - minX) * 1.38;
        const angle = pathAngle(index) + talent.y / maxY * .32;
        const point = polar(distance, angle);
        return { talent, ...point, radius: talent.name ? radii[talent.size] || 13 : 3 };
      });
    });
    const byId = new Map(nodes.map(node => [node.talent.id, node]));
    const learned = learnedSet();
    let html = '<g class="wheel-rings" aria-hidden="true">' +
      [225, 500, 800, 1100, 1400, 1700, 1950].map(radius => `<circle cx="0" cy="0" r="${radius}"/>`).join('') + '</g>';
    for (const { branch, index } of visiblePaths) {
      const angle = pathAngle(index);
      const a = polar(1950, angle - Math.PI / 8), b = polar(1950, angle + Math.PI / 8);
      const label = polar(1940, angle);
      const root = nodes.find(node => node.talent.pathId === branch.id && node.talent.isRoot);
      const color = wheelColors[index];
      const title = branch.id === 'clan' && state.clan ? state.clan : pathName(branch);
      html += `<path class="wheel-sector" d="M0 0 L${a.x} ${a.y} A1950 1950 0 0 1 ${b.x} ${b.y} Z" style="--sector:${color}"/>
        <text class="wheel-heading" x="${label.x}" y="${label.y}" fill="${color}" text-anchor="middle">${esc(title)}</text>
        <text class="wheel-spent" x="${label.x}" y="${label.y + 40}" text-anchor="middle">${spentInPath(branch.id)} pts</text>`;
      if (root) html += `<line class="talent-edge ${learned.has(root.talent.id) ? 'learned' : ''}" x1="0" y1="0" x2="${root.x}" y2="${root.y}"/>`;
    }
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
          label = lines.map((line, i) => `<text class="${talent.size === 'Minor' ? 'minor-label' : ''}" x="${x}" y="${top + 14 + i * lineHeight}" text-anchor="middle">${esc(line)}</text>`).join('');
          break;
        }
      }
      const controls = talent.name ? ` role="button" tabindex="0" aria-label="${esc(name)}${talent.level > MAX_TALENT_LEVEL ? ' · conteúdo futuro' : ''}"` : '';
      const iconRadius = radius - 3;
      const glyph = talent.name ? `<image class="talent-glyph" href="${iconPath(talentIcon(talent))}" x="${x - iconRadius}" y="${y - iconRadius}" width="${iconRadius * 2}" height="${iconRadius * 2}" aria-hidden="true"></image>` : '';
      html += `<g class="talent-node ${status}${talent.level > MAX_TALENT_LEVEL ? ' future-talent' : ''}${talent.id === state.selectedTalent ? ' selected-talent' : ''}" data-talent="${talent.id}"${controls}><title>${esc(name)} · Nv. ${talent.level}</title><circle cx="${x}" cy="${y}" r="${radius}"></circle>${glyph}${label}</g>`;
    });
    html += `<g class="wheel-center" aria-hidden="true"><circle r="145"/><text y="-40" text-anchor="middle">PONTOS LIVRES</text><text class="wheel-total" y="35" text-anchor="middle">${talentTotal() - talentSpent()}</text><text y="81" text-anchor="middle">de ${talentTotal()}</text></g>`;
    svg.innerHTML = html;
    resizeTree();
    const host = $('#treeScroll');
    if (treeNeedsFit && host.clientWidth > 0 && host.clientHeight > 0) fitTree();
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
      const condition = CONDITION_LABELS[bonus.condition] || bonus.conditionText;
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
      ${talent.gift?.active ? `<h3>JUTSU ATIVO · GRAU ${talent.gift.rank}</h3><p class="jutsu-title">${jutsuIcon(talent.gift.icon)}<strong>${esc(talent.gift.name)}</strong></p>${jutsuDescription(talent.gift)}<p>${jutsuCosts(talent.gift, activeBonuses(), '', talent.pathId === 'clan')}</p>` : bonuses && !talent.gift ? '<p>Bônus passivo · dispensa espaço na barra de jutsus.</p>' : ''}
      <h3>PRÉ-REQUISITOS</h3><p>${talent.isRoot ? 'Talento inicial' : esc(parents || 'Conexão anterior')}${talent.choice ? `<br>Escolha exclusiva: ${esc(talent.choice)}` : ''}</p>
      ${bonuses ? `<h3>EFEITOS</h3><ul>${bonuses}</ul>` : ''}
      ${renderTalentUnlock(talent, isLearned)}
      ${talent.name && (isLearned || status.ok) ? `<button class="talent-action ${isLearned ? 'remove' : ''}" data-single-talent ${status.ok ? '' : 'disabled'}>${isLearned ? 'Remover talento' : 'Aprender só este'}</button>` : ''}
      ${isLearned && status.reason ? `<p class="detail-reason">${esc(status.reason)}</p>` : ''}`;
  }

  function clanJutsus(clan) {
    return Object.entries(GUIDE.clanVariants[clan] || {})
      .filter(([, card]) => card.gift)
      .map(([id, card]) => ({ id, name: card.gift.name, gift: card.gift, level: card.level }))
      .sort((a, b) => a.level - b.level);
  }

  function renderClanCatalog() {
    $('#clanVillageTabs').innerHTML = Object.entries(VILLAGE_META).map(([key, [label]]) => `<button class="${catalogVillage === key ? 'active' : ''}" data-catalog-village="${key}">${label}</button>`).join('');
    $('#clanCatalog').innerHTML = DATA.villages[catalogVillage].map(clan => {
      const meta = clanMeta(clan);
      const meaning = PT.clanMeaning?.[meta.meaning] || meta.meaning;
      const updated = { Toitsu: 'Proteção e controle com areia.', Jakusha: 'Combate com marionetes.', Yagyu: 'Técnicas de gelo e controle.', Kazuki: 'Técnicas com lâminas ósseas.' };
      const description = updated[clan] || PT.clanBlurb?.[meta.blurb] || meta.blurb;
      const jutsus = clanJutsus(clan).map(item => `<div class="clan-jutsu"><div class="slot">${SLOT_NAMES[item.id] || item.id}</div><div><strong>${esc(PT.clanJutsuName?.[item.name] || item.name)}</strong>${jutsuDescription(item.gift)}<p>Nv. ${item.level} · ${jutsuCosts(item.gift, new Map())}</p></div></div>`).join('');
      return `<article class="clan-card ${state.clan === clan ? 'selected' : ''}"><div class="clan-card-head"><div><h2>${esc(clan)}</h2><div class="meaning">${esc(meaning)}</div></div><div class="village-tag">${VILLAGE_META[catalogVillage][0].toUpperCase()}</div></div><p class="clan-description">${esc(description)}</p><div class="clan-jutsus">${jutsus}</div></article>`;
    }).join('');
  }

  function savedBuilds() { try { return JSON.parse(localStorage.getItem('nin.build.forge.saved') || '{}'); } catch (_) { return {}; } }
  function renderSavedBuilds() { const select = $('#savedBuilds'); const current = select.value; select.innerHTML = '<option value="">Builds salvas</option>' + Object.keys(savedBuilds()).sort().map(name => `<option value="${esc(name)}">${esc(name)}</option>`).join(''); if (savedBuilds()[current]) select.value = current; }
  function setClan(clan) {
    if (state.clan === clan) return;
    state.clan = clan;
    state.learned = state.learned.filter(id => TALENTS.get(id).pathId !== 'clan');
    state.activePath = clan && clan !== GENIUS ? CLAN_PATH_INDEX : 0;
    state.selectedTalent = '';
    treeNeedsFit = true;
    treeCenter = { x: 0, y: 0 };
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
    if (path) { state.activePath = Number(path.dataset.path); state.selectedTalent = ''; renderPathTabs(); renderTalentTree(); focusTalentPath(state.activePath); renderTalentDetail(); persist(); return; }
    const node = event.target.closest('[data-talent]');
    if (node) {
      state.selectedTalent = node.dataset.talent;
      state.activePath = TALENTS.get(state.selectedTalent).pathIndex;
      renderTalentTree();
      renderPathTabs();
      renderTalentDetail();
      persist();
      return;
    }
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
  $('#jutsuSlots').addEventListener('click', ({ target }) => {
    const slot = target.closest('[data-jutsu-slot]');
    if (!slot || Number(slot.dataset.jutsuSlot) >= jutsuCapacity()) return;
    selectedJutsuSlot = Number(slot.dataset.jutsuSlot);
    renderJutsuLoadout();
    $('#jutsuPicker').focus();
  });
  $('#jutsuPicker').addEventListener('click', ({ target }) => {
    const choice = target.closest('[data-jutsu-choice]');
    if (!choice) return;
    const id = choice.dataset.jutsuChoice;
    const capacity = jutsuCapacity();
    if (selectedJutsuSlot >= capacity || !jutsuChoices.get(id)?.unlocked || (state.jutsuSlots.slice(0, capacity).includes(id) && state.jutsuSlots[selectedJutsuSlot] !== id)) return;
    state.jutsuSlots = state.jutsuSlots.map((value, index) => index >= capacity && value === id ? '' : value);
    state.jutsuSlots[selectedJutsuSlot] = id;
    const next = state.jutsuSlots.slice(0, capacity).indexOf('');
    if (next !== -1) selectedJutsuSlot = next;
    renderJutsuLoadout();
    $('#jutsuPicker').focus({ preventScroll: true });
    persist();
  });
  $('#removeJutsuSlot').addEventListener('click', () => {
    state.jutsuSlots[selectedJutsuSlot] = '';
    renderJutsuLoadout();
    $('#jutsuPicker').focus();
    persist();
  });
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
    state.activePath = TALENTS.get(state.selectedTalent).pathIndex;
    renderTalentTree();
    renderPathTabs();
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
    if (field === 'model') {
      state.ringModels[ring] = target.value;
      state.ringVariants[ring] = RINGS.get(target.value)?.variants[0]?.id || '';
    } else if (field === 'variant') {
      state.ringVariants[ring] = target.value;
    } else {
      state.rings[ring][slot] = sanitizeRingSlot({ ...state.rings[ring][slot], [field]: target.value });
    }
    renderAll();
  });
  $('#ringSlots').addEventListener('focusout', ({ target }) => {
    const { ring, slot, field } = target.dataset;
    if (field === 'value') target.value = state.rings[ring][slot].value || '';
  });
  $('#combatTime').addEventListener('change', event => { state.combatTime = event.target.value; renderAll(); });
  for (const [key, { max }] of Object.entries(APEX_STACKS)) {
    $(`#${key}`).addEventListener('change', ({ target }) => {
      state[key] = clamp(Math.trunc(Number(target.value) || 0), 0, max);
      renderAll();
    });
  }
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
  $('#level').addEventListener('change', event => setLevel(event.target.value));
  $('#levelRange').addEventListener('input', event => setLevel(event.target.value));
  $('#resetAttributes').addEventListener('click', () => { state.stats = structuredClone(initialState.stats); renderAll(); toast('Atributos redistribuídos.'); });
  $('#resetTalents').addEventListener('click', () => { if (!confirm('Remover todos os talentos aprendidos?')) return; state.learned = []; state.selectedTalent = ''; renderAll(); });
  $('#talentSearch').addEventListener('input', applyTalentSearch);
  $('#saveBuild').addEventListener('click', () => { const name = prompt('Nome para salvar esta build:', state.name || 'Minha build'); if (!name) return; const builds = savedBuilds(); builds[name] = state; localStorage.setItem('nin.build.forge.saved', JSON.stringify(builds)); renderSavedBuilds(); toast('Build salva no navegador.'); });
  $('#savedBuilds').addEventListener('change', event => { const saved = savedBuilds()[event.target.value]; if (!saved) return; state = sanitizeState(saved); renderAll(); toast('Build carregada.'); });
  $('#shareBuild').addEventListener('click', async () => { const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(state)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); const url = `${location.href.split('#')[0]}#b=${encoded}`; try { await navigator.clipboard.writeText(url); toast('Link da build copiado.'); } catch (_) { prompt('Copie o link da build:', url); } });

  let drag = null;
  let suppressTreeClick = false;
  const treeHost = $('#treeScroll');
  $('#talentTree').addEventListener('dblclick', event => {
    const node = event.target.closest('[data-talent]');
    if (!node) return;
    const talent = TALENTS.get(node.dataset.talent);
    if (state.learned.includes(talent.id)) return;
    const plan = planTalentUnlock(talent);
    if (plan.reason || !plan.added?.length) return toast(plan.reason || 'Talento indisponível.');
    state.learned = plan.learned;
    renderAll();
  });
  $('#talentTree').addEventListener('contextmenu', event => {
    const node = event.target.closest('[data-talent]');
    if (!node) return;
    event.preventDefault();
    const talent = TALENTS.get(node.dataset.talent);
    if (!state.learned.includes(talent.id)) return;
    const status = checkRemove(talent);
    if (!status.ok) return toast(status.reason);
    state.learned = state.learned.filter(id => id !== talent.id);
    renderAll();
  });
  treeHost.addEventListener('wheel', event => {
    event.preventDefault();
    if (!event.deltaY) return;
    const rect = treeHost.getBoundingClientRect();
    const anchor = { x: event.clientX - rect.left - rect.width / 2, y: event.clientY - rect.top - rect.height / 2 };
    const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? rect.height : 1);
    setTreeZoom(treeZoom * Math.exp(clamp(-delta * .0018, -.5, .5)), anchor);
  }, { passive: false });
  $('#treePan').addEventListener('input', event => {
    treeCenter.x = Number(event.target.value) - Number(event.target.max) / 2;
    scheduleTreeResize();
  });
  $('#treeZoomOut').addEventListener('click', () => setTreeZoom(treeZoom / 1.25));
  $('#treeZoomIn').addEventListener('click', () => setTreeZoom(treeZoom * 1.25));
  $('#treeFit').addEventListener('click', fitTree);
  $('#treeExpand').addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await $('#talentWorkspace').requestFullscreen();
    } catch (_) { toast('Tela cheia indisponível neste navegador.'); }
  });
  document.addEventListener('fullscreenchange', () => {
    $('#treeExpand').textContent = document.fullscreenElement ? 'Sair da tela cheia' : 'Tela cheia';
    fitTree();
  });
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => {
    if (treeNeedsFit && treeHost.clientWidth && treeHost.clientHeight) fitTree();
    else scheduleTreeResize();
  }).observe(treeHost);

  treeHost.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    suppressTreeClick = false;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, center: { ...treeCenter }, moving: false };
  });
  treeHost.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (!drag.moving) {
      if (Math.hypot(dx, dy) < 5) return;
      drag.moving = true;
      suppressTreeClick = true;
      treeHost.setPointerCapture(event.pointerId);
      treeHost.classList.add('dragging');
    }
    treeCenter.x = drag.center.x - dx / treeZoom;
    treeCenter.y = drag.center.y - dy / treeZoom;
    scheduleTreeResize();
  });
  function finishTreeDrag(event) {
    if (!drag || event.pointerId !== drag.id) return;
    drag = null;
    treeHost.classList.remove('dragging');
  }
  treeHost.addEventListener('pointerup', finishTreeDrag);
  treeHost.addEventListener('pointercancel', finishTreeDrag);
  treeHost.addEventListener('lostpointercapture', finishTreeDrag);
  treeHost.addEventListener('pointerleave', event => {
    if (drag && !drag.moving) finishTreeDrag(event);
  });
  treeHost.addEventListener('click', event => {
    if (!suppressTreeClick) return;
    suppressTreeClick = false;
    event.preventDefault();
    event.stopPropagation();
  }, true);
  treeHost.addEventListener('selectstart', event => event.preventDefault());
  treeHost.addEventListener('dragstart', event => event.preventDefault());
  treeHost.addEventListener('keydown', event => {
    const movement = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (!movement) return;
    event.preventDefault();
    treeCenter.x += movement[0] * 80 / treeZoom;
    treeCenter.y += movement[1] * 80 / treeZoom;
    scheduleTreeResize();
  });

  renderAll();
})();
