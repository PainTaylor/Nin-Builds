(() => {
  'use strict';
  const DATA = window.NIN_DATA;
  const PATHS = DATA.tree.paths;
  const PT = DATA.translations || {};
  const CLAN_ORDER = { 'clan.a3': 1, 'clan.a6': 2, 'clan.a9': 3, 'clan.cap': 4, 'clan.apex': 5 };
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
  const CLAN_PATH_INDEX = PATHS.findIndex(path => path.id === 'clan');
  const ELEMENTS = new Set(['Fire', 'Wind', 'Lightning', 'Earth', 'Water']);
  const formatDamage = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });
  PATHS.forEach((path, pathIndex) => path.talents.forEach(talent => {
    talent.pathIndex = pathIndex;
    TALENTS.set(talent.id, talent);
  }));

  const initialState = {
    name: 'Meu Ninja', level: 70, village: '', clan: '', masteries: [],
    stats: { str: 5, for: 5, int: 5, agi: 5, cha: 5 }, learned: [], activePath: 0, selectedTalent: '', damageTarget: 'neutral'
  };
  let state = loadInitial();
  let catalogVillage = state.village || 'Leaf';
  const $ = selector => document.querySelector(selector);
  const $$ = selector => [...document.querySelectorAll(selector)];
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const talentName = talent => PT.talentName?.[talent.name] || talent.name || 'Conexão';
  const talentText = talent => PT.talentText?.[talent.text] || talent.text || '';
  const pathName = path => PT.pathName?.[path.name] || ({ Combat: 'Combate', Genjutsu: 'Genjutsu', Ninjutsu: 'Ninjutsu', Sensory: 'Sensorial', Utility: 'Utilidade', Clan: 'Clã', Sage: 'Sábio', Support: 'Suporte' }[path.name] || path.name);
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
    next.level = clamp(Number(value.level) || 70, 1, 70);
    next.village = DATA.villages[value.village] ? value.village : '';
    next.clan = DATA.villages[next.village]?.includes(value.clan) ? value.clan : '';
    next.masteries = Array.isArray(value.masteries) ? value.masteries.filter(item => DATA.masteries.includes(item)).slice(0, 2) : [];
    Object.keys(next.stats).forEach(key => next.stats[key] = clamp(Number(value.stats?.[key]) || 5, 5, 300));
    next.learned = Array.isArray(value.learned) ? value.learned.filter(id => TALENTS.has(id)) : [];
    next.activePath = clamp(Number(value.activePath) || 0, 0, PATHS.length - 1);
    next.selectedTalent = TALENTS.has(value.selectedTalent) ? value.selectedTalent : '';
    next.damageTarget = value.damageTarget === 'player' ? 'player' : 'neutral';
    if (!next.clan) next.learned = next.learned.filter(id => TALENTS.get(id).pathId !== 'clan');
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
    if (level <= 1) return 0;
    return (Math.min(level, 50) - 1) * 5 + (level > 50 ? (Math.min(level, 60) - 50) * 4 : 0) + (level > 60 ? (Math.min(level, 70) - 60) * 3 : 0);
  }
  function attributeUsed() { return Object.values(state.stats).reduce((sum, value) => sum + value - 5, 0); }
  function talentTotal() { return state.level >= 2 ? 3 * (state.level - 1) : 0; }
  function talentSpent() { return state.learned.reduce((sum, id) => sum + (TALENTS.get(id)?.cost || 0), 0); }
  function spentInPath(pathId, except = '') { return state.learned.reduce((sum, id) => { const talent = TALENTS.get(id); return sum + (id !== except && talent?.pathId === pathId ? talent.cost : 0); }, 0); }

  function loadClanTree() {
    const techniques = new Map(clanJutsus(state.clan).map(jutsu => [jutsu.id, jutsu]));
    for (const slot of PATHS[CLAN_PATH_INDEX].talents) {
      const technique = techniques.get(slot.id);
      const name = technique
        ? PT.clanJutsuName?.[technique.name] || technique.name
        : slot.isRoot ? state.clan : `Nó ${slot.id.split('.')[1].toUpperCase()}`;
      TALENTS.set(slot.id, {
        ...slot,
        name,
        text: technique ? PT.clanJutsuText?.[technique.gift.text] || technique.gift.text
          : 'Nó de progressão. O efeito deste nó não está disponível nos dados da árvore.',
        gift: technique?.gift
      });
    }
  }

  function renderAll() {
    loadClanTree();
    const bonuses = activeBonuses();
    renderIdentity();
    renderAttributes();
    renderCombat(bonuses);
    renderJutsus(bonuses);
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
  }

  function renderAttributes() {
    const total = attributeBudget();
    const used = attributeUsed();
    const remaining = total - used;
    $('#attributeRemaining').textContent = remaining;
    $('#attributeRemaining').style.color = remaining < 0 ? 'var(--red)' : '';
    $('#attributeUsed').textContent = used;
    $('#attributeTotal').textContent = total;
    $('#budgetFill').style.width = `${Math.min(100, total ? used / total * 100 : 0)}%`;
    $('#budgetFill').style.background = remaining < 0 ? 'var(--red)' : '';
    $('#attributeList').innerHTML = Object.entries(ATTRS).map(([key, [name, abbr, note]]) => `
      <div class="attribute-row">
        <div class="attribute-name"><strong>${name} <small>${abbr}</small></strong><small>${note}</small></div>
        <button class="stat-btn" data-stat="${key}" data-delta="-1" ${state.stats[key] <= 5 ? 'disabled' : ''}>−</button>
        <div class="stat-value">${state.stats[key]}</div>
        <button class="stat-btn" data-stat="${key}" data-delta="1" ${remaining <= 0 ? 'disabled' : ''}>+</button>
      </div>`).join('');
  }

  function activeBonuses() {
    const totals = new Map();
    for (const id of state.learned) {
      const talent = TALENTS.get(id);
      if (!talent || !pathUnlocked(PATHS[talent.pathIndex]) || state.level < talent.level) continue;
      for (const bonus of talent.bonuses || []) {
        if (bonus.unit !== 'Percent' || (bonus.condition && bonus.condition !== 'None') || bonus.conditionText) continue;
        totals.set(bonus.effect, (totals.get(bonus.effect) || 0) + bonus.value);
      }
    }
    return totals;
  }

  function applyBonuses(base, bonuses, effects, damage = false) {
    const targetBonus = damage && state.damageTarget === 'player' ? bonuses.get('PlayerDamage') || 0 : 0;
    const total = effects.reduce((sum, effect) => sum + (bonuses.get(effect) || 0), targetBonus);
    return { amount: base * (1 + total / 10000), percent: total / 100 };
  }

  function jutsuDamageEffects(mastery, stat) {
    const effects = ['JutsuDamage', 'AllDamage'];
    if (ELEMENTS.has(mastery)) effects.push('ElementalJutsuDamage', 'MasteredNatureDamage', `${mastery}JutsuDamage`);
    if (mastery === 'Taijutsu') effects.push('TaijutsuDamage');
    if (mastery === 'Weapon Master') effects.push('WeaponDamage');
    if (mastery === 'Medical' && stat === 'int') effects.push('MedicalJutsuDamage');
    return effects;
  }

  function renderCombat(bonuses) {
    const f = DATA.formulas;
    const hp = f.hpBase + state.stats.for * f.hpScale;
    const chakra = f.chakraBase + state.stats.cha * f.chakraScale;
    const auto = 5 + Math.floor(state.level / 3) + Math.floor((state.stats[f.unarmedStat] - 5) * f.unarmedScale);
    const tool = (base, stat, scale) => base + Math.floor(state.stats[stat] * scale);
    const show = (id, base, effects, damage) => {
      $(id).textContent = formatDamage.format(applyBonuses(base, bonuses, effects, damage).amount);
    };
    $('#damageTarget').value = state.damageTarget;
    show('#hpValue', hp, ['MaxHealth']);
    show('#chakraValue', chakra, ['MaxChakra']);
    show('#autoValue', auto, ['MeleeDamage', 'TaijutsuDamage', 'AllDamage'], true);
    const thrownEffects = ['WeaponDamage', 'NinjaToolDamage', 'AllDamage'];
    show('#kunaiValue', tool(f.kunaiBase, f.kunaiStat, f.kunaiScale), thrownEffects, true);
    show('#shurikenValue', tool(f.shurikenBase, f.shurikenStat, f.shurikenScale), thrownEffects, true);
    show('#senbonValue', tool(f.senbonBase, f.senbonStat, f.senbonScale), thrownEffects, true);
    const origin = state.village ? `<strong>${VILLAGE_META[state.village][0]}</strong>${state.clan ? ` · ${esc(state.clan)}` : ' · escolha um clã'}` : '<strong>Origem pendente</strong> · escolha uma vila';
    const mastery = state.masteries.length ? state.masteries.join(' + ') : 'Escolha suas maestrias';
    $('#originSummary').innerHTML = `${origin}<br>${esc(mastery)}`;
  }

  function renderJutsus(bonuses) {
    const host = $('#jutsuGrid');
    if (!state.masteries.length) {
      host.innerHTML = '<div class="empty-state"><strong>Escolha suas maestrias</strong>Os jutsus, requisitos e dano calculado aparecerão aqui.</div>';
      return;
    }
    const cards = [];
    state.masteries.forEach(mastery => (DATA.jutsus[mastery] || []).forEach(jutsu => {
      const stat = jutsu.statReq?.stat || 'int';
      const statValue = state.stats[stat] || 0;
      const unlocked = state.level >= jutsu.levelReq && statValue >= (jutsu.statReq?.value || 0);
      const base = jutsu.baseDamage + Math.floor(statValue * jutsu.scaling);
      const utility = mastery === 'Medical' && stat === 'cha';
      const result = base && !utility ? applyBonuses(base, bonuses, jutsuDamageEffects(mastery, stat), true) : { amount: base, percent: 0 };
      const talentBonus = result.percent ? ` · ${result.percent > 0 ? '+' : ''}${formatDamage.format(result.percent)}% dos talentos` : '';
      const metric = utility ? (jutsu.name === 'Chakra Transfer' ? 'CHAKRA' : 'CURA') : 'DANO';
      cards.push(`<article class="jutsu-card ${unlocked ? '' : 'locked'}">
        <div><span class="mastery">${esc(mastery.toUpperCase())}</span><h3>${esc(jutsu.name)}</h3><div class="requirements">Nv. ${jutsu.levelReq} · ${ATTRS[stat]?.[1] || stat.toUpperCase()} ${jutsu.statReq?.value || 0}</div></div>
        <div class="jutsu-damage"><strong>${formatDamage.format(result.amount)}</strong><small>${unlocked ? metric : 'BLOQUEADO'}</small></div>
        <div class="jutsu-formula">${jutsu.baseDamage} base + ${ATTRS[stat]?.[1] || stat.toUpperCase()} × ${String(jutsu.scaling).replace('.', ',')}${talentBonus}</div>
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
    gate.textContent = ready
      ? `${VILLAGE_META[state.village][0]} · ${state.clan}. A árvore de clã inclui os cinco jutsus do anexo. Nós com efeitos ainda desconhecidos aparecem com códigos de progressão.`
      : '';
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
      return `<button class="path-tab ${index === state.activePath ? 'active' : ''} ${locked ? 'locked' : ''}" data-path="${index}" aria-pressed="${index === state.activePath}">${esc(label)}<span>${locked ? `Nv. ${path.unlockLevel}` : learned}</span></button>`;
    }).join('');
  }

  function choiceRival(talent) {
    if (!talent.choice) return '';
    return state.learned.find(id => id !== talent.id && TALENTS.get(id)?.choice === talent.choice) || '';
  }

  function checkLearn(talent) {
    if (!state.village || !state.clan) return { ok: false, reason: 'Escolha vila e clã primeiro.' };
    const path = PATHS[talent.pathIndex];
    if (state.level < path.unlockLevel) return { ok: false, reason: `A árvore abre no nível ${path.unlockLevel}.` };
    if (!talent.name) return { ok: false, reason: 'Este nó apenas conecta talentos.' };
    if (talent.wait && talent.wait !== 'None') return { ok: false, reason: 'Conteúdo marcado para uma atualização posterior.' };
    if (state.level < talent.level) return { ok: false, reason: `Requer nível ${talent.level}.` };
    if (!talent.isRoot && !(talent.parents || []).some(id => learnedSet().has(id))) return { ok: false, reason: 'Aprenda ao menos um talento anterior.' };
    const rival = choiceRival(talent);
    if (rival) return { ok: false, reason: `Escolha exclusiva com ${talentName(TALENTS.get(rival))}.` };
    const pathSpent = spentInPath(talent.pathId);
    if (talent.pathPointsNeeded > pathSpent) return { ok: false, reason: `Requer ${talent.pathPointsNeeded} pontos nesta árvore (${pathSpent} atuais).` };
    if (talentSpent() + talent.cost > talentTotal()) return { ok: false, reason: 'Pontos de talento insuficientes.' };
    return { ok: true, reason: '' };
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

  function wrap(text, max = 18) {
    const words = String(text).split(/\s+/); const lines = []; let line = '';
    for (const word of words) { const next = line ? `${line} ${word}` : word; if (next.length > max && line) { lines.push(line); line = word; } else line = next; }
    if (line) lines.push(line); return lines.slice(0, 2);
  }

  function renderTalentTree() {
    const path = PATHS[state.activePath];
    const svg = $('#talentTree');
    $('#activePathName').textContent = path.id === 'clan' && state.clan ? `Clã ${state.clan}` : pathName(path);
    $('#activePathMeta').textContent = path.id === 'clan' && state.clan ? `${state.clan} · abre no nível ${path.unlockLevel}` : `${path.talents.filter(t => t.name).length} talentos · abre no nível ${path.unlockLevel}`;
    if (!path.talents.length) { svg.innerHTML = ''; return; }
    const xs = path.talents.map(t => t.x); const ys = path.talents.map(t => t.y);
    const minX = Math.min(...xs) - 170; const maxX = Math.max(...xs) + 170;
    const minY = Math.min(...ys) - 65; const maxY = Math.max(...ys) + 90;
    svg.setAttribute('viewBox', `${minX} ${minY} ${maxX - minX} ${maxY - minY}`);
    svg.setAttribute('width', Math.max(850, maxX - minX));
    svg.setAttribute('height', Math.max(600, maxY - minY));
    const byId = new Map(path.talents.map(t => [t.id, t]));
    const learned = learnedSet();
    let html = '';
    path.talents.forEach(talent => (talent.parents || []).forEach(parentId => {
      const parent = byId.get(parentId); if (!parent) return;
      html += `<line class="talent-edge ${learned.has(talent.id) && learned.has(parentId) ? 'learned' : ''}" x1="${parent.x}" y1="${parent.y}" x2="${talent.x}" y2="${talent.y}"></line>`;
    }));
    path.talents.map(slot => TALENTS.get(slot.id)).forEach(talent => {
      const isLearned = learned.has(talent.id);
      const status = isLearned ? 'learned' : checkLearn(talent).ok ? 'available' : 'locked';
      const radius = talent.size === 'Apex' ? 17 : talent.size === 'Capstone' ? 15 : talent.size === 'Grand' ? 13 : talent.size === 'Major' ? 11 : talent.name ? 9 : 3;
      const lines = talent.name ? wrap(talentName(talent)) : [];
      html += `<g class="talent-node ${status}" data-talent="${talent.id}"><title>${esc(talentName(talent))}</title><circle cx="${talent.x}" cy="${talent.y}" r="${radius}"></circle>${lines.map((line, i) => `<text x="${talent.x}" y="${talent.y + radius + 13 + i * 11}" text-anchor="middle">${esc(line)}</text>`).join('')}</g>`;
    });
    svg.innerHTML = html;
    applyTalentSearch();
  }

  function applyTalentSearch() {
    const query = ($('#talentSearch').value || '').trim().toLowerCase();
    $$('#talentTree .talent-node').forEach(node => {
      node.classList.remove('hit', 'dim');
      if (!query) return;
      const talent = TALENTS.get(node.dataset.talent);
      const text = [talentName(talent), talentText(talent), ...(talent.bonuses || []).map(effectLabel)].join(' ').toLowerCase();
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
    host.innerHTML = `<div class="detail-path">${esc(pathName(PATHS[talent.pathIndex]).toUpperCase())}</div>
      <h2>${esc(talentName(talent))}</h2>
      <div class="detail-chips"><span class="detail-chip">${talent.cost} pts</span><span class="detail-chip">Nível ${talent.level}</span>${talent.pathPointsNeeded ? `<span class="detail-chip">${talent.pathPointsNeeded} na árvore</span>` : ''}</div>
      ${talentText(talent) ? `<p>${esc(talentText(talent))}</p>` : ''}
      ${talent.gift ? `<p>${esc(PT.clanJutsuKind?.[talent.gift.kind] || talent.gift.kind)}</p>` : ''}
      <h3>PRÉ-REQUISITOS</h3><p>${talent.isRoot ? 'Talento inicial' : esc(parents || 'Conexão anterior')}${talent.choice ? `<br>Escolha exclusiva: ${esc(talent.choice)}` : ''}</p>
      ${bonuses ? `<h3>EFEITOS</h3><ul>${bonuses}</ul>` : ''}
      ${talent.name ? `<button class="talent-action ${isLearned ? 'remove' : ''}" ${status.ok ? '' : 'disabled'}>${isLearned ? 'Remover talento' : 'Aprender talento'}</button>` : ''}
      ${status.reason ? `<p class="detail-reason">${esc(status.reason)}</p>` : ''}`;
  }

  function clanJutsus(clan) {
    const prefix = `${clan.toLowerCase()}.`;
    return DATA.clans.jutsuTalents.filter(item => String(item.gift?.family || '').toLowerCase().startsWith(prefix)).sort((a, b) => (CLAN_ORDER[a.id] || 99) - (CLAN_ORDER[b.id] || 99));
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
    const stat = event.target.closest('[data-stat]');
    if (stat) { const key = stat.dataset.stat; state.stats[key] = clamp(state.stats[key] + Number(stat.dataset.delta), 5, 300); renderAll(); return; }
    const path = event.target.closest('[data-path]');
    if (path) { state.activePath = Number(path.dataset.path); state.selectedTalent = ''; renderPathTabs(); renderTalentTree(); renderTalentDetail(); persist(); return; }
    const node = event.target.closest('[data-talent]');
    if (node) { state.selectedTalent = node.dataset.talent; renderTalentTree(); renderTalentDetail(); persist(); return; }
    const catalog = event.target.closest('[data-catalog-village]');
    if (catalog) { catalogVillage = catalog.dataset.catalogVillage; renderClanCatalog(); return; }
    if (event.target.closest('.talent-action')) {
      const talent = TALENTS.get(state.selectedTalent); const isLearned = learnedSet().has(talent.id); const status = isLearned ? checkRemove(talent) : checkLearn(talent);
      if (!status.ok) return toast(status.reason);
      state.learned = isLearned ? state.learned.filter(id => id !== talent.id) : [...state.learned, talent.id];
      renderAll();
    }
  });

  $('#characterName').addEventListener('input', event => { state.name = event.target.value || 'Meu Ninja'; $('#heroBuildName').textContent = state.name; persist(); });
  $('#damageTarget').addEventListener('change', event => { state.damageTarget = event.target.value; renderAll(); });
  const setLevel = value => { state.level = clamp(Number(value) || 1, 1, 70); renderAll(); };
  $('#level').addEventListener('change', event => setLevel(event.target.value));
  $('#levelRange').addEventListener('input', event => setLevel(event.target.value));
  $('#resetAttributes').addEventListener('click', () => { state.stats = structuredClone(initialState.stats); renderAll(); toast('Atributos redistribuídos.'); });
  $('#resetTalents').addEventListener('click', () => { if (!confirm('Remover todos os talentos aprendidos?')) return; state.learned = []; state.selectedTalent = ''; renderAll(); });
  $('#talentSearch').addEventListener('input', applyTalentSearch);
  $('#saveBuild').addEventListener('click', () => { const name = prompt('Nome para salvar esta build:', state.name || 'Minha build'); if (!name) return; const builds = savedBuilds(); builds[name] = state; localStorage.setItem('nin.build.forge.saved', JSON.stringify(builds)); renderSavedBuilds(); toast('Build salva no navegador.'); });
  $('#savedBuilds').addEventListener('change', event => { const saved = savedBuilds()[event.target.value]; if (!saved) return; state = sanitizeState(saved); renderAll(); toast('Build carregada.'); });
  $('#shareBuild').addEventListener('click', async () => { const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(state)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); const url = `${location.href.split('#')[0]}#b=${encoded}`; try { await navigator.clipboard.writeText(url); toast('Link da build copiado.'); } catch (_) { prompt('Copie o link da build:', url); } });

  let drag = null;
  $('#treeScroll').addEventListener('pointerdown', event => { if (event.target.closest('.talent-node')) return; const host = $('#treeScroll'); drag = { x: event.clientX, y: event.clientY, left: host.scrollLeft, top: host.scrollTop }; host.setPointerCapture(event.pointerId); });
  $('#treeScroll').addEventListener('pointermove', event => { if (!drag) return; const host = $('#treeScroll'); host.scrollLeft = drag.left - (event.clientX - drag.x); host.scrollTop = drag.top - (event.clientY - drag.y); });
  $('#treeScroll').addEventListener('pointerup', () => { drag = null; });

  renderAll();
})();
