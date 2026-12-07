import { Big } from '../core/bignum';
import { FAMILY_NAMES, GEAR, RARITY_COLORS, RARITY_NAMES, SKILLS, WEAPON_FAMILIES, gearName, STAGE, STATS, type SkillId, type StatId, type WeaponFamily } from '../core/balance';
import {
  canUpgradeAnyGear,
  drawGear,
  grantIdle,
  equipBest,
  equipGear,
  gearLevelUpCost,
  learnSkill,
  levelUpGear,
  toggleGearLock,
  upgradeAllGear,
  upgradeStat,
} from '../core/actions';
import {
  affordableLevels,
  combatPower,
  gearEffect,
  idleReward,
  passiveGoldPerSec,
  skillCost,
  skillDamage,
  skillUnlocked,
  stageInfo,
  statCostN,
  type IdleReward,
} from '../core/formulas';
import { gearId, parseGearId, type GearKey, type GearType } from '../core/state';
import { DUNGEON, gemDungeonInfo, goldDungeonInfo, type DungeonKind } from '../core/dungeon';
import {
  ACHIEVEMENTS,
  DAILY_QUESTS,
  achievementView,
  claimAchievement,
  claimDaily,
  claimableCount,
  dailyAllView,
  dailyViews,
  type QuestView,
} from '../core/quests';
import type { DungeonResult } from '../scenes/BattleScene';
import { store } from '../game/store';
import iconShuriken from '../assets/icons/skill-shuriken.png';
import iconShadow from '../assets/icons/skill-shadow.png';
import iconFlash from '../assets/icons/skill-flash.png';
import iconAura from '../assets/icons/skill-aura.png';

type Tab = 'stats' | 'skills' | 'gear' | 'quests' | 'dungeon';
type BuyMode = 1 | 10 | 'max';

const $ = <T extends HTMLElement>(sel: string) => document.querySelector(sel) as T;

let tab: Tab = 'stats';
let buyMode: BuyMode = 1;
let renderQueued = false;
let onChallengeBoss: () => void = () => {};
let enterDungeon: (kind: DungeonKind) => boolean = () => false;
let inDungeon: () => boolean = () => false;

/** 스킬 아이콘 PNG (수리검 · 그림자 · 일섬 · 살기). */
const SKILL_ICONS: Record<SkillId, string> = { slash: iconShuriken, whirl: iconShadow, thunder: iconFlash, rage: iconAura };
/** index.html 스프라이트의 먹색 도형 id. */
const STAT_ICONS: Record<StatId, string> = {
  atk: 'i-sword',
  hp: 'i-heart',
  regen: 'i-leaf',
  aspd: 'i-wind',
  critRate: 'i-target',
  critDmg: 'i-burst',
  multiShot: 'i-multi',
  dodge: 'i-dodge',
};
/** 장 제목에 쓰는 챕터별 장소 이름 (1부터, 5 이후 반복). */
const CHAPTER_NAMES = ['대나무 숲', '벚꽃 마을', '석양 성곽', '달밤 신사', '설산'];

// ACT-A5a: the dodge icon (a figure slipping away from a slash) is added to the sprite at startup, so index.html stays untouched
document.body.insertAdjacentHTML(
  'beforeend',
  '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><symbol id="i-dodge" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 5.5l9 13" opacity=".45"/><path d="M13 3.5l-4 7 5 3-3 7"/><path d="M17.5 7.5h3.5M18.5 12h2.5" opacity=".7"/></g></symbol></svg>',
);

const sym = (id: string, cls = 'sv'): string => `<svg class="${cls}" viewBox="0 0 24 24"><use href="#${id}" /></svg>`;
const coin = (): string => sym('i-coin-gold', 'ic coin');
const gemIc = (): string => sym('i-gem', 'ic gem');
const skillImg = (id: SkillId): string => `<img src="${SKILL_ICONS[id]}" alt="" draggable="false" />`;
/** 던전 제목 앞의 이모지·기호를 떼고 이름만 남긴다. */
const plainTitle = (t: string): string => t.replace(/^[^\p{L}\p{N}]+/u, '');
/** "💰 황금 동굴 · 3처치" → "황금 동굴" */
const dungeonName = (t: string): string => plainTitle(t).replace(/\s*·.*$/, '');

export function mountHud(opts: {
  onChallengeBoss: () => void;
  enterDungeon: (kind: DungeonKind) => boolean;
  inDungeon: () => boolean;
}): void {
  onChallengeBoss = opts.onChallengeBoss;
  enterDungeon = opts.enterDungeon;
  inDungeon = opts.inDungeon;
  window.addEventListener('dungeon-end', (ev) => showDungeonResult((ev as CustomEvent<DungeonResult>).detail));
  $('#tabs').addEventListener('click', (ev) => {
    const btn = (ev.target as HTMLElement).closest<HTMLElement>('[data-tab]');
    if (!btn) return;
    tab = btn.dataset.tab as Tab;
    queueRender();
  });
  $('#panel').addEventListener('click', onPanelClick);
  setupHoldRepeat($('#panel'));
  $('#modal').addEventListener('click', onModalClick);
  $('#boss-btn').addEventListener('click', () => onChallengeBoss());
  $('#skillbar').innerHTML = SKILLS.map(
    (s) => `<div class="skill-slot" data-skill="${s.id}">${skillImg(s.id)}<i></i></div>`,
  ).join('');
  store.subscribe(queueRender);
  window.addEventListener('passive-gold', (ev) => floatGain((ev as CustomEvent<string>).detail));
  render();
  setInterval(tick, 100);
  maybeShowIdle();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') maybeShowIdle();
  });
}

/** Small "+X" that drifts up from the gold counter on each passive tick. */
function floatGain(text: string): void {
  const host = $('.gold-res');
  const el = document.createElement('span');
  el.className = 'gain';
  el.textContent = `+${text}`;
  host.appendChild(el);
  el.addEventListener('animationend', () => el.remove());
}

function queueRender(): void {
  if (renderQueued) return;
  renderQueued = true;
  setTimeout(() => {
    renderQueued = false;
    render();
  }, 120);
}

// ---------- fast HUD tick (bars, cooldowns) ----------

function tick(): void {
  const b = store.battle;
  const bossBox = $('#boss-box');
  const d = b.dungeon;
  bossBox.classList.toggle('active', b.bossActive || !!d);
  if (d) {
    $('#boss-name').textContent = plainTitle(d.title);
    $('#place').textContent = dungeonName(d.title);
    $('#boss-time').textContent = `${d.timeLeft.toFixed(1)}s`;
    $('#boss-hp').style.display = d.hpRatio === null ? 'none' : '';
    if (d.hpRatio !== null) $('#boss-hp i').style.width = `${(d.hpRatio * 100).toFixed(1)}%`;
  } else if (b.bossActive) {
    $('#boss-name').textContent = 'BOSS';
    $('#boss-hp').style.display = '';
    $('#boss-hp i').style.width = `${(b.bossHpRatio * 100).toFixed(1)}%`;
    $('#boss-time').textContent = `${b.bossTimeLeft.toFixed(1)}s`;
  }
  for (const s of SKILLS) {
    const el = document.querySelector<HTMLElement>(`.skill-slot[data-skill="${s.id}"]`);
    if (!el) continue;
    const learned = store.state.skillLevels[s.id] > 0;
    el.classList.toggle('locked', !learned);
    el.classList.toggle('active', s.id === 'rage' && b.rageActive);
    (el.querySelector('i') as HTMLElement).style.height = learned ? `${(b.skillCooldowns[s.id] * 100).toFixed(0)}%` : '100%';
  }
}

// ---------- full render ----------

function render(): void {
  const s = store.state;
  const info = stageInfo(s.stage);
  const h = store.stats(false);
  $('#gold').textContent = s.gold.format();
  $('#passive').textContent = `+${passiveGoldPerSec(s).format()}/s`;
  $('#gems').textContent = s.gems.toLocaleString('en-US');
  $('#stage').textContent = `STAGE ${info.label}`;
  const dg = store.battle.dungeon;
  $('#place').textContent = dg ? dungeonName(dg.title) : CHAPTER_NAMES[(info.chapter - 1) % CHAPTER_NAMES.length];
  $('#power').textContent = `전투력 ${combatPower(h).format()}`;
  const prog = Math.min(1, s.stageKills / STAGE.mobsPerStage);
  $('#wave i').style.width = `${prog * 100}%`;
  const ready = s.stageKills >= STAGE.mobsPerStage;
  $('#wave-label').textContent = ready ? (s.autoBoss ? '보스 등장!' : '보스 도전 가능') : `${s.stageKills} / ${STAGE.mobsPerStage}`;
  $('#boss-btn').classList.toggle('show', !s.autoBoss);

  const claimable = claimableCount(s) > 0;
  document.querySelectorAll<HTMLElement>('#tabs [data-tab]').forEach((b) => {
    b.classList.toggle('on', b.dataset.tab === tab);
    if (b.dataset.tab === 'quests') b.classList.toggle('dot', claimable);
  });
  const panel = $('#panel');
  const renderers: Record<Tab, () => string> = {
    stats: renderStats,
    skills: renderSkills,
    gear: renderGear,
    quests: renderQuests,
    dungeon: renderDungeon,
  };
  panel.classList.toggle('pgear', tab === 'gear');
  const oldList = tab === 'gear' ? panel.querySelector<HTMLElement>('.glist') : null;
  const listTop = oldList?.scrollTop ?? 0;
  // keyboard focus on a filter radio: restore it only if that very node gets replaced by this render
  const focused = document.activeElement as HTMLElement | null;
  const radioFocus = focused?.matches?.('#panel .gfilter input, #panel .gfam input') ? (focused as HTMLInputElement) : null;
  patchPanel(panel, renderers[tab]());
  if (tab === 'gear') {
    // the owned list is replaced whenever a card changes: keep its scroll (or jump to top after a filter change)
    const list = panel.querySelector<HTMLElement>('.glist');
    if (list) list.scrollTop = gearScrollReset ? 0 : listTop;
    gearScrollReset = false;
    if (radioFocus && focused && !focused.isConnected) {
      panel.querySelector<HTMLInputElement>(`input[name="${radioFocus.name}"][value="${radioFocus.value}"]`)?.focus();
    }
  }
}

let lastPanelHtml = '';

/**
 * Replace only the rows that changed. Rebuilding the whole panel with innerHTML
 * cost ~10-17ms per render on a phone (layout of every row) and ran on most
 * kills, which dropped a game frame each time. Untouched rows also keep their
 * DOM node, so a held button stays the same element.
 */
function patchPanel(panel: HTMLElement, html: string): void {
  if (html === lastPanelHtml) return;
  lastPanelHtml = html;
  const tpl = document.createElement('template');
  tpl.innerHTML = html;
  const next = Array.from(tpl.content.children);
  const cur = Array.from(panel.children);
  if (next.length !== cur.length) {
    const scroll = panel.scrollTop;
    panel.replaceChildren(...next);
    panel.scrollTop = scroll;
    return;
  }
  next.forEach((n, i) => {
    if (!cur[i].isEqualNode(n)) cur[i].replaceWith(n);
  });
}

function statValueText(id: StatId): string {
  const h = store.stats(false);
  switch (id) {
    case 'atk':
      return h.atk.format();
    case 'hp':
      return h.maxHp.format();
    case 'regen':
      return `${h.regen.format()}/s`;
    case 'aspd':
      return `${h.aspd.toFixed(2)}회/s`;
    case 'critRate':
      return `${(h.critRate * 100).toFixed(1)}%`;
    case 'critDmg':
      return `${(h.critDmg * 100).toFixed(0)}%`;
    case 'multiShot':
      return `${(h.multiShot * 100).toFixed(1)}%`;
    case 'dodge':
      return `${(h.dodge * 100).toFixed(1)}%`;
  }
}

function renderStats(): string {
  const s = store.state;
  const modes: BuyMode[] = [1, 10, 'max'];
  const head = `<div class="row-head"><h2>능력치 강화</h2><div class="seg">${modes
    .map((m) => `<button data-action="mode" data-mode="${m}" class="${buyMode === m ? 'on' : ''}">${m === 'max' ? 'MAX' : '×' + m}</button>`)
    .join('')}</div></div>`;
  const rows = STATS.map((d) => {
    const lv = s.statLevels[d.id];
    if (s.bestStage < d.unlockStage) {
      return `<div class="row locked"><b class="ico">${sym('i-lock')}</b><div class="meta"><b>${d.name}</b><small>스테이지 ${stageInfo(d.unlockStage).label} 도달 시 해금</small></div></div>`;
    }
    const maxed = lv >= d.maxLevel;
    let count = buyMode === 'max' ? affordableLevels(d.id, lv, s.gold) : Math.min(buyMode, d.maxLevel - lv);
    if (buyMode === 'max' && count === 0) count = 1;
    const cost = maxed ? Big.ZERO : statCostN(d.id, lv, Math.max(1, count));
    const can = !maxed && s.gold.gte(cost);
    return `<div class="row">
      <b class="ico">${sym(STAT_ICONS[d.id])}</b>
      <div class="meta"><b>${d.name}</b><small>Lv.${lv}</small></div>
      <span class="val">${statValueText(d.id)}</span>
      <button class="buy ${can ? '' : 'off'}" data-action="stat" data-id="${d.id}" ${maxed ? 'disabled' : ''}>
        ${maxed ? 'MAX' : `<span>+${Math.max(1, count)}</span><span class="cost">${coin()} ${cost.format()}</span>`}
      </button>
    </div>`;
  }).join('');
  return head + rows;
}

function renderSkills(): string {
  const s = store.state;
  const h = store.stats(false);
  return SKILLS.map((d) => {
    const lv = s.skillLevels[d.id];
    if (!skillUnlocked(s, d.id)) {
      return `<div class="row locked"><b class="ico">${sym('i-lock')}</b><div class="meta"><b>${d.name}</b><small>스테이지 ${stageInfo(d.unlockStage).label} 도달 시 해금</small></div></div>`;
    }
    const cost = skillCost(d.id, lv);
    const can = s.gold.gte(cost);
    const effect =
      d.id === 'rage'
        ? `${d.buffDuration}초간 공격력 x${(1.5 + 0.1 * Math.max(0, lv - 1)).toFixed(1)}`
        : `피해 ${skillDamage({ ...s, skillLevels: { ...s.skillLevels, [d.id]: Math.max(1, lv) } }, h, d.id).format()}${d.hits > 1 ? ` x${d.hits}` : ''}`;
    return `<div class="row">
      <b class="ico img">${skillImg(d.id)}</b>
      <div class="meta"><b>${d.name} <em>${lv > 0 ? 'Lv.' + lv : '미습득'}</em></b><small>${d.desc} · ${effect} · 쿨 ${d.cooldown}s</small></div>
      <button class="buy ${can ? '' : 'off'}" data-action="skill" data-id="${d.id}">
        <span>${lv > 0 ? '강화' : '습득'}</span><span class="cost">${coin()} ${cost.format()}</span>
      </button>
    </div>`;
  }).join('');
}

// ---------- quests ----------

function untilMidnight(): string {
  const now = new Date();
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
  const min = Math.max(0, Math.floor((end - now.getTime()) / 60000));
  return `${Math.floor(min / 60)}시간 ${min % 60}분 후 초기화`;
}

function questRow(v: QuestView, icon: string, action: string, fmt: (n: number) => string = (n) => n.toLocaleString('en-US')): string {
  const pct = Math.min(100, (v.progress / v.goal) * 100);
  const btn = v.claimed
    ? `<button class="buy off" disabled><span>완료</span></button>`
    : `<button class="buy ${v.done ? 'gold' : 'off'}" data-action="${action}" data-id="${v.id}"><span>${v.done ? '받기' : '진행 중'}</span><span class="cost">${gemIc()} ${v.gems}</span></button>`;
  return `<div class="row quest ${v.claimed ? 'claimed' : ''}">
    <b class="ico">${sym(icon)}</b>
    <div class="meta"><b>${v.label}</b><div class="qbar"><i style="width:${pct.toFixed(1)}%"></i><span>${fmt(v.progress)} / ${fmt(v.goal)}</span></div></div>
    ${btn}
  </div>`;
}

function renderQuests(): string {
  const s = store.state;
  const minutes = (n: number) => `${Math.floor(n / 60)}분`;
  const daily = dailyViews(s)
    .map((v) => {
      const def = DAILY_QUESTS.find((q) => q.id === v.id)!;
      return questRow(v, 'i-scroll', 'qclaim', def.counter === 'playSec' ? minutes : undefined);
    })
    .join('');
  const all = questRow(dailyAllView(s), 'i-gift', 'qclaim');
  const ach = ACHIEVEMENTS.map((a) => questRow(achievementView(s, a), 'i-trophy', 'aclaim')).join('');
  return `<div class="row-head"><span>일일 퀘스트</span><span>${untilMidnight()}</span></div>${daily}${all}
    <div class="row-head sec"><span>업적 · 달성할수록 목표와 보상이 커져요</span></div>${ach}`;
}

// ---------- dungeons ----------

function renderDungeon(): string {
  const s = store.state;
  const busy = inDungeon();
  const btn = (kind: DungeonKind) => {
    const keys = s.daily.keys[kind];
    const label = busy ? '진행 중' : keys > 0 ? '입장' : '열쇠 없음';
    return `<button class="buy wide ${kind === 'gold' ? 'gold' : ''} ${busy || keys <= 0 ? 'off' : ''}" data-action="dungeon" data-kind="${kind}">${label}</button>`;
  };
  const g = goldDungeonInfo(s);
  const lv = s.gemDungeonLevel;
  const m = gemDungeonInfo(lv);
  return `<div class="row-head"><span>열쇠는 매일 자정에 ${DUNGEON.keysPerDay}개씩 충전돼요</span></div>
    <div class="dg gold">
      <div class="dg-h"><b>${sym('i-gold')} 황금 동굴</b><span class="key">${sym('i-key')} ${s.daily.keys.gold} / ${DUNGEON.keysPerDay}</span></div>
      <p>${DUNGEON.durationSec}초 동안 몰려오는 황금 고블린을 쓰러뜨린 만큼 골드를 받아요.</p>
      <small>처치당 ${coin()} ${g.goldPerKill.format()} · 입장 시 열쇠 1개 사용</small>
      ${btn('gold')}
    </div>
    <div class="dg gem">
      <div class="dg-h"><b>${sym('i-gem')} 보석 광산 <em>Lv.${lv}</em></b><span class="key">${sym('i-key')} ${s.daily.keys.gem} / ${DUNGEON.keysPerDay}</span></div>
      <p>${DUNGEON.durationSec}초 안에 수정 골렘을 쓰러뜨리면 보석을 받고 다음 단계가 열려요.</p>
      <small>보스 체력 ${m.bossHp.format()} · 클리어 보상 ${gemIc()} ${m.gems} · 실패하면 열쇠가 줄지 않아요</small>
      ${btn('gem')}
    </div>`;
}

function showDungeonResult(r: DungeonResult): void {
  if (r.kind === 'gold') {
    openModal(`<h3>황금 동굴</h3>
      <p class="idle-time">고블린 ${r.kills}마리를 쓰러뜨렸어요</p>
      <div class="idle-rw"><span>${coin()} ${r.gold}</span></div>
      <button class="buy wide gold" data-action="close">확인</button>`);
  } else if (r.cleared) {
    openModal(`<h3>보석 광산 Lv.${r.level} 클리어!</h3>
      <p class="idle-time">다음 단계 Lv.${r.level + 1}이 열렸어요</p>
      <div class="idle-rw"><span>${gemIc()} ${r.gems}</span></div>
      <button class="buy wide gold" data-action="close">확인</button>`);
  } else {
    openModal(`<h3>보석 광산 Lv.${r.level} 실패</h3>
      <p class="idle-time">열쇠는 그대로예요. 더 강해져서 다시 도전하세요!</p>
      <button class="buy wide" data-action="close">확인</button>`);
  }
  store.changed();
}

// GEAR-ART-02: type × rarity icons, bundled with hashed URLs and decoded up front so cards never flash empty
const GEAR_ICONS = import.meta.glob('../assets/gear/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
function gearIconUrl(k: GearKey): string {
  const name = k.type === 'weapon' ? `weapon-${k.family ?? 'sword'}` : 'armor';
  return GEAR_ICONS[`../assets/gear/${name}-r${k.rarity}.webp`] ?? '';
}
/** "무기 · 검" style kind text for a piece: weapons carry their family. */
function gearKindLabel(k: GearKey, sep: string): string {
  return k.type === 'weapon' ? `무기${sep}${FAMILY_NAMES[k.family ?? 'sword']}` : '방어구';
}
// An <img> that fails to load hides itself and reveals the SVG symbol under it. The failed URL is remembered and
// gearCard() renders `nofx` from the start, so the template keeps matching the DOM (patchPanel's isEqualNode would
// otherwise replace the grid on every unrelated update and drop focus). Failure counts for the whole session.
const failedIcons = new Set<string>();
document.addEventListener(
  'error', // doesn't bubble → capture phase
  (ev) => {
    const t = ev.target;
    if (!(t instanceof HTMLImageElement) || !t.closest('.gi')) return;
    const url = t.getAttribute('src') ?? '';
    failedIcons.add(url);
    // cards and equipment slots share this icon markup: update every already-rendered one with the same URL
    document.querySelectorAll<HTMLImageElement>('.gi img').forEach((im) => {
      if (im.getAttribute('src') === url) im.parentElement?.classList.add('nofx');
    });
  },
  true,
);
for (const url of Object.values(GEAR_ICONS)) {
  const im = new Image();
  im.src = url;
  void im.decode?.().catch(() => {});
}

function gearIconHtml(k: GearKey): string {
  const url = gearIconUrl(k);
  return `<span class="gi${failedIcons.has(url) ? ' nofx' : ''}"><span class="gfb">${sym(k.type === 'weapon' ? 'i-sword2' : 'i-armor')}</span><img src="${url}" alt="" draggable="false" /></span>`;
}

function gearCard(id: string, compact = false): string {
  const k = parseGearId(id);
  const g = store.state.gear[id];
  const eq = store.state.equipped[k.type] === id;
  const canLv = g && g.copies >= gearLevelUpCost(g.level) && g.level < GEAR.maxLevel;
  const label = [
    gearName(k),
    `${RARITY_NAMES[k.rarity]} ${gearKindLabel(k, ' ')}`,
    g ? `Lv.${g.level}` : '',
    g ? `중복 ${g.copies}/${gearLevelUpCost(g.level)}` : '',
    eq ? '장착 중' : '',
    g?.locked ? '잠김' : '',
  ]
    .filter(Boolean)
    .join(', ');
  return `<button class="gear r${k.rarity} ${eq ? 'eq' : ''}" data-action="gear" data-id="${id}" aria-label="${label}" style="--rc:${RARITY_COLORS[k.rarity]}">
    ${gearIconHtml(k)}
    <span class="gt">${k.tier + 1}${k.type === 'weapon' ? `<em>${FAMILY_NAMES[k.family ?? 'sword']}</em>` : ''}</span>${k.tier > 0 ? `<span class="gs s${k.tier}"><i></i><i></i><i></i></span>` : ''}
    ${g ? `<span class="gl">Lv.${g.level}</span>` : ''}
    ${!compact && g ? `<span class="gc ${canLv ? 'up' : ''}">${g.copies}/${gearLevelUpCost(g.level)}</span>` : ''}
    ${eq ? '<span class="geq">E</span>' : ''}
    ${g?.locked ? `<span class="glk">${sym('i-lock')}</span>` : ''}
  </button>`;
}

/** Short result line after 일괄 강화; cleared by a timer. */
let gearNote = '';
let gearNoteTimer = 0;

// GEAR-UI-02: equipment slots. `ready:false` slots are shown locked; once a gear type exists for them, flip `ready`
// (and add the type to GearType) and both the slot and the filter radio switch on.
const GEAR_SLOTS = [
  { id: 'weapon', label: '무기', ready: true },
  { id: 'armor', label: '방어구', ready: true },
  { id: 'earring', label: '귀걸이', ready: false },
  { id: 'ring', label: '반지', ready: false },
] as const;
let gearFilter: GearType = 'weapon'; // session only, never saved
let familyFilter: WeaponFamily | 'all' = 'all'; // weapon sub-filter, session only
let gearScrollReset = false;

function gearSlotHtml(slot: (typeof GEAR_SLOTS)[number]): string {
  if (!slot.ready) {
    return `<div class="gslot off" role="img" aria-label="${slot.label}, 준비 중"><span class="gcirc">${sym('i-lock')}</span><span class="txt"><b>${slot.label}</b><small>준비 중</small></span></div>`;
  }
  const s = store.state;
  const id = s.equipped[slot.id];
  const g = id ? s.gear[id] : undefined;
  if (!id || !g) {
    return `<button class="gslot vacant" data-action="gslot" data-slot="${slot.id}" aria-label="${slot.label} 슬롯, 비어 있음"><span class="gcirc"></span><span class="txt"><b>${slot.label}</b><small>비어 있음</small></span></button>`;
  }
  const k = parseGearId(id);
  return `<button class="gslot r${k.rarity}" data-action="gslot" data-slot="${slot.id}" data-id="${id}" aria-label="${slot.label} 슬롯, ${gearName(k)}${k.type === 'weapon' ? ` (${FAMILY_NAMES[k.family ?? 'sword']})` : ''}, Lv.${g.level}, 장착 중" style="--rc:${RARITY_COLORS[k.rarity]}"><span class="gcirc">${gearIconHtml(k)}<span class="geq">E</span></span><span class="txt"><b>${slot.label}</b><small>Lv.${g.level}</small></span></button>`;
}

function renderGear(): string {
  const s = store.state;
  const owned = Object.keys(s.gear).sort((a, b) => {
    const ka = parseGearId(a);
    const kb = parseGearId(b);
    return ka.type.localeCompare(kb.type) || kb.rarity - ka.rarity || kb.tier - ka.tier;
  });
  const sum = (type: 'weapon' | 'armor') => {
    let v = 0;
    for (const id of owned) {
      const k = parseGearId(id);
      if (k.type === type) v += gearEffect(k, s.gear[id].level, false);
    }
    const eq = s.equipped[type];
    if (eq) v += gearEffect(parseGearId(eq), s.gear[eq].level, true);
    return (v * 100).toFixed(0);
  };
  const head = `<div class="gacha">
    <div><b>장비 소환</b><small>보유 효과는 모두 합산, 장착 효과는 ${GEAR.equipMulOfOwned}배</small></div>
    <div class="gbtns">
      <button class="buy ${s.gems >= GEAR.drawCostGem ? '' : 'off'}" data-action="draw" data-n="1"><span>1회</span><span class="cost">${gemIc()} ${GEAR.drawCostGem}</span></button>
      <button class="buy gold ${s.gems >= GEAR.draw10CostGem ? '' : 'off'}" data-action="draw" data-n="10"><span>10회</span><span class="cost">${gemIc()} ${GEAR.draw10CostGem}</span></button>
    </div>
  </div>`;
  const left = `<section class="gleft">
    <h4>장착 장비</h4>
    <div class="gstage">${GEAR_SLOTS.map(gearSlotHtml).join('')}</div>
    ${gearNote ? `<div class="gnote">${gearNote}</div>` : `<div class="gsum2"><span>공격력 +${sum('weapon')}%</span><span>체력 +${sum('armor')}%</span></div>`}
  </section>`;
  const showFam = gearFilter === 'weapon';
  const mine = owned.filter((id) => {
    const k = parseGearId(id);
    return k.type === gearFilter && (!showFam || familyFilter === 'all' || k.family === familyFilter);
  });
  const famChips = showFam
    ? `<fieldset class="gfam"><legend>무기 계열</legend>${(['all', ...WEAPON_FAMILIES] as const)
        .map(
          (f) =>
            `<label class="gchip"><input type="radio" name="gear-family" value="${f}" data-action="gfamily" ${f === familyFilter ? 'checked' : ''} /><span>${f === 'all' ? '전체' : FAMILY_NAMES[f]}</span></label>`,
        )
        .join('')}</fieldset>`
    : '';
  const radios = GEAR_SLOTS.filter((x) => x.ready)
    .map(
      (x) =>
        `<label class="gradio"><input type="radio" name="gear-type" value="${x.id}" data-action="gfilter" ${x.id === gearFilter ? 'checked' : ''} /><span>${x.label}</span></label>`,
    )
    .join('');
  const right = `<section class="gright">
    <h4>보유 장비</h4>
    <fieldset class="gfilter"><legend>장비 종류</legend>${radios}<span class="gcount" role="img" aria-label="보유 장비 ${mine.length}개">보유 ${mine.length}</span></fieldset>
    ${famChips}
    <div class="glist">${mine.length ? mine.map((id) => gearCard(id)).join('') : `<p class="empty">${owned.length ? (showFam && familyFilter !== 'all' ? `${FAMILY_NAMES[familyFilter]} 계열 장비가 아직 없어요.` : '이 종류의 장비가 아직 없어요.') : '아직 장비가 없어요. 소환해 보세요!'}</p>`}</div>
  </section>`;
  const foot = `<div class="gfoot"><button class="mini ${canUpgradeAnyGear(s) ? '' : 'off'}" data-action="upgradeall">일괄 강화</button><button class="mini" data-action="equipbest">최고 장착</button></div>`;
  return head + left + right + foot;
}

// ---------- interactions ----------

function onPanelClick(ev: Event): void {
  const el = (ev.target as HTMLElement).closest<HTMLElement>('[data-action]');
  if (!el) return;
  const s = store.state;
  switch (el.dataset.action) {
    case 'mode':
      buyMode = el.dataset.mode === 'max' ? 'max' : (Number(el.dataset.mode) as BuyMode);
      break;
    case 'stat':
    case 'skill':
      if (suppressClick) {
        suppressClick = false;
        return;
      }
      if (buyOnce(el.dataset.action, el.dataset.id!)) pulse(el);
      else shake(el);
      break;
    case 'draw': {
      const res = drawGear(s, Number(el.dataset.n) as 1 | 10, Math.random);
      if (res) showDraw(res);
      else shake(el);
      break;
    }
    case 'equipbest':
      equipBest(s);
      break;
    case 'gfilter': {
      const v = (el as HTMLInputElement).value as GearType;
      if (v !== gearFilter) {
        gearFilter = v;
        gearScrollReset = true;
      }
      store.changed();
      return;
    }
    case 'gfamily': {
      const v = (el as HTMLInputElement).value as WeaponFamily | 'all';
      if (v !== familyFilter && (v === 'all' || (WEAPON_FAMILIES as readonly string[]).includes(v))) {
        familyFilter = v;
        gearScrollReset = true;
      }
      store.changed();
      return;
    }
    case 'gslot': {
      const slot = el.dataset.slot as GearType;
      if (el.dataset.id) {
        showGearDetail(el.dataset.id);
      } else if (slot !== gearFilter) {
        gearFilter = slot;
        gearScrollReset = true;
      }
      break;
    }
    case 'upgradeall': {
      if (!canUpgradeAnyGear(s)) {
        shake(el);
        break;
      }
      const r = upgradeAllGear(s);
      gearNote = `장비 ${r.items}개 · +${r.levels}레벨`;
      window.clearTimeout(gearNoteTimer);
      gearNoteTimer = window.setTimeout(() => {
        gearNote = '';
        store.changed();
      }, 2800);
      break;
    }
    case 'qclaim':
      if (claimDaily(s, el.dataset.id!) > 0) pulse(el);
      else shake(el);
      break;
    case 'aclaim':
      if (claimAchievement(s, el.dataset.id!) > 0) pulse(el);
      else shake(el);
      break;
    case 'dungeon':
      if (!enterDungeon(el.dataset.kind as DungeonKind)) shake(el);
      break;
    case 'gear':
      showGearDetail(el.dataset.id!);
      break;
  }
  store.changed();
}

/** One stat/skill purchase. Shared by tap and hold-repeat. */
function buyOnce(action: string, id: string): boolean {
  const s = store.state;
  if (action === 'stat') return upgradeStat(s, id as StatId, buyMode === 'max' ? Infinity : buyMode) > 0;
  return learnSkill(s, id as SkillId);
}

// ---------- hold to repeat ----------

const HOLD_DELAY_MS = 350; // press this long before repeating starts
const REPEAT_START_MS = 150; // first repeat interval
const REPEAT_MIN_MS = 40; // fastest interval after accelerating
const MOVE_CANCEL_PX = 10; // finger moved this far = scrolling, not holding

let suppressClick = false;

/**
 * Long-press on a stat/skill buy button repeats the purchase, speeding up over time.
 * A short tap still goes through the normal click handler. The panel re-renders
 * on every purchase (buttons are replaced), so we remember action+id and look the
 * button up again for feedback.
 */
function setupHoldRepeat(panel: HTMLElement): void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let startX = 0;
  let startY = 0;

  const stop = () => {
    if (timer) clearTimeout(timer);
    timer = null;
  };

  panel.addEventListener('pointerdown', (ev) => {
    const el = (ev.target as HTMLElement).closest<HTMLElement>('[data-action]');
    const action = el?.dataset.action;
    if (!el || (action !== 'stat' && action !== 'skill')) return;
    const id = el.dataset.id!;
    stop();
    suppressClick = false;
    startX = ev.clientX;
    startY = ev.clientY;

    let interval = REPEAT_START_MS;
    const step = () => {
      suppressClick = true; // the release after a hold must not buy once more
      const ok = buyOnce(action, id);
      store.changed();
      const btn = panel.querySelector<HTMLElement>(`[data-action="${action}"][data-id="${id}"]`);
      if (!ok) {
        if (btn) shake(btn);
        return stop();
      }
      if (btn) pulse(btn);
      interval = Math.max(REPEAT_MIN_MS, interval * 0.85);
      timer = setTimeout(step, interval);
    };
    timer = setTimeout(step, HOLD_DELAY_MS);
  });

  panel.addEventListener('pointermove', (ev) => {
    if (timer && Math.hypot(ev.clientX - startX, ev.clientY - startY) > MOVE_CANCEL_PX) stop();
  });
  for (const type of ['pointerup', 'pointercancel', 'pointerleave'] as const) {
    panel.addEventListener(type, stop);
  }
  // Android long-press would otherwise open a context menu
  panel.addEventListener('contextmenu', (ev) => ev.preventDefault());
}

function pulse(el: HTMLElement): void {
  el.classList.remove('pulse');
  void el.offsetWidth;
  el.classList.add('pulse');
}

function shake(el: HTMLElement): void {
  el.classList.remove('nope');
  void el.offsetWidth;
  el.classList.add('nope');
}

function openModal(html: string): void {
  const m = $('#modal');
  m.innerHTML = `<div class="card">${html}</div>`;
  m.classList.add('open');
}

function closeModal(): void {
  $('#modal').classList.remove('open');
}

function onModalClick(ev: Event): void {
  const t = ev.target as HTMLElement;
  if (t.id === 'modal') return closeModal();
  const el = t.closest<HTMLElement>('[data-action]');
  if (!el) return;
  const s = store.state;
  switch (el.dataset.action) {
    case 'close':
      closeModal();
      break;
    case 'claim':
      if (pendingIdle) grantIdle(s, pendingIdle, Date.now());
      pendingIdle = null;
      store.save();
      closeModal();
      break;
    case 'equip':
      equipGear(s, el.dataset.id!);
      closeModal();
      break;
    case 'gearup':
      if (levelUpGear(s, el.dataset.id!)) showGearDetail(el.dataset.id!);
      break;
    case 'gearlock':
      toggleGearLock(s, el.dataset.id!);
      showGearDetail(el.dataset.id!);
      break;
    case 'reset':
      store.reset();
      break;
  }
  store.changed();
}

function showDraw(keys: GearKey[]): void {
  const cards = keys
    .map((k, i) => `<div class="pop" style="animation-delay:${i * 60}ms">${gearCard(gearId(k), true)}<small>${gearName(k)}</small></div>`)
    .join('');
  openModal(`<h3>소환 결과</h3><div class="draw">${cards}</div><button class="buy wide" data-action="close">확인</button>`);
}

function showGearDetail(id: string): void {
  const k = parseGearId(id);
  const g = store.state.gear[id];
  if (!g) return;
  const stat = k.type === 'weapon' ? '공격력' : '체력';
  const owned = (gearEffect(k, g.level, false) * 100).toFixed(1);
  const equip = (gearEffect(k, g.level, true) * 100).toFixed(1);
  const need = gearLevelUpCost(g.level);
  const eq = store.state.equipped[k.type] === id;
  openModal(`<div class="rtag" style="--rc:${RARITY_COLORS[k.rarity]}">${RARITY_NAMES[k.rarity]} · ${k.type === 'weapon' ? FAMILY_NAMES[k.family ?? 'sword'] : '방어구'}</div><h3 class="rname" style="--rc:${RARITY_COLORS[k.rarity]}">${gearName(k)}</h3>
    <div class="detail">${gearCard(id, true)}
      <ul><li>레벨 <b>${g.level}</b> / ${GEAR.maxLevel}</li><li>보유 효과 ${stat} <b>+${owned}%</b></li><li>장착 효과 ${stat} <b>+${equip}%</b></li><li>중복 보유 <b>${g.copies}</b>개</li></ul>
    </div>
    <div class="mbtns">
      <button class="buy ${g.copies >= need && g.level < GEAR.maxLevel ? '' : 'off'}" data-action="gearup" data-id="${id}"><span>강화</span><span class="cost">중복 ${need}개</span></button>
      <button class="buy gold" data-action="equip" data-id="${id}" ${eq ? 'disabled' : ''}><span>${eq ? '장착 중' : '장착'}</span></button>
    </div>
    <p class="rule">보유 효과는 모두 합산되고, 장착 효과는 ${GEAR.equipMulOfOwned}배예요.</p>
    <button class="mini lockrow ${g.locked ? 'on' : ''}" data-action="gearlock" data-id="${id}">${sym('i-lock')} ${g.locked ? '잠금 해제' : '잠금'}<small>${g.locked ? '일괄 강화에서 제외 중' : '일괄 강화에서 제외'}</small></button>
    <button class="link" data-action="close">닫기</button>`);
}

function fmtDuration(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return h > 0 ? `${h}시간 ${m}분` : `${m}분`;
}

let pendingIdle: IdleReward | null = null;

function maybeShowIdle(): void {
  if (pendingIdle) return; // popup already showing an unclaimed reward
  const r = idleReward(store.state, Date.now());
  if (!r) return;
  pendingIdle = r;
  store.state.lastSeen = Date.now(); // consume the absence so it can't be granted twice
  openModal(`<svg class="pop-mark" viewBox="0 0 24 24"><path d="M12 2.5l8.2 4.75v9.5L12 21.5l-8.2-4.75v-9.5z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8.5 15.5l7-7-1 5.2z" fill="currentColor"/></svg><h3>방치 보상</h3>
    <p class="idle-time">${fmtDuration(r.seconds)} 동안 뚜비가 사냥했어요</p>
    <div class="idle-rw"><span>${coin()} ${r.gold.format()}</span><span>${gemIc()} ${r.gems}</span></div>
    <small class="hint">최대 12시간까지 쌓여요</small>
    <button class="buy wide gold" data-action="claim">받기</button>`);
}

export function showSettings(): void {
  openModal(`<h3>설정</h3><p>저장은 이 브라우저에 자동으로 돼요.</p>
    <button class="buy wide off" data-action="reset">처음부터 다시 하기</button>
    <button class="link" data-action="close">닫기</button>`);
}
