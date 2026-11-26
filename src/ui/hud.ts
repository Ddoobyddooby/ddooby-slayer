import { Big } from '../core/bignum';
import { GEAR, RARITY_COLORS, RARITY_NAMES, SKILLS, STAGE, STATS, type SkillId, type StatId } from '../core/balance';
import {
  drawGear,
  grantIdle,
  equipBest,
  equipGear,
  gearLevelUpCost,
  learnSkill,
  levelUpGear,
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
import { gearId, parseGearId, type GearKey } from '../core/state';
import { store } from '../game/store';

type Tab = 'stats' | 'skills' | 'gear';
type BuyMode = 1 | 10 | 'max';

const $ = <T extends HTMLElement>(sel: string) => document.querySelector(sel) as T;

let tab: Tab = 'stats';
let buyMode: BuyMode = 1;
let renderQueued = false;
let onChallengeBoss: () => void = () => {};

const SKILL_ICONS: Record<SkillId, string> = { slash: '🌊', whirl: '🌀', thunder: '⚡', rage: '🔥' };
const STAT_ICONS: Record<StatId, string> = {
  atk: '⚔️',
  hp: '❤️',
  regen: '💚',
  aspd: '💨',
  critRate: '🎯',
  critDmg: '💥',
  multiShot: '✨',
};

export function mountHud(opts: { onChallengeBoss: () => void }): void {
  onChallengeBoss = opts.onChallengeBoss;
  $('#tabs').addEventListener('click', (ev) => {
    const btn = (ev.target as HTMLElement).closest<HTMLElement>('[data-tab]');
    if (!btn) return;
    tab = btn.dataset.tab as Tab;
    queueRender();
  });
  $('#panel').addEventListener('click', onPanelClick);
  $('#modal').addEventListener('click', onModalClick);
  $('#boss-btn').addEventListener('click', () => onChallengeBoss());
  $('#skillbar').innerHTML = SKILLS.map(
    (s) => `<div class="skill-slot" data-skill="${s.id}"><span>${SKILL_ICONS[s.id]}</span><i></i></div>`,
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
  $('#hero-hp i').style.width = `${(b.heroHpRatio * 100).toFixed(1)}%`;
  const bossBox = $('#boss-box');
  bossBox.classList.toggle('active', b.bossActive);
  if (b.bossActive) {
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
  $('#power').textContent = `전투력 ${combatPower(h).format()}`;
  const prog = Math.min(1, s.stageKills / STAGE.mobsPerStage);
  $('#wave i').style.width = `${prog * 100}%`;
  const ready = s.stageKills >= STAGE.mobsPerStage;
  $('#wave-label').textContent = ready ? (s.autoBoss ? '보스 등장!' : '보스 도전 가능') : `${s.stageKills} / ${STAGE.mobsPerStage}`;
  $('#boss-btn').classList.toggle('show', !s.autoBoss);

  document.querySelectorAll<HTMLElement>('#tabs [data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
  const panel = $('#panel');
  const scroll = panel.scrollTop;
  panel.innerHTML = tab === 'stats' ? renderStats() : tab === 'skills' ? renderSkills() : renderGear();
  panel.scrollTop = scroll;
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
  }
}

function renderStats(): string {
  const s = store.state;
  const modes: BuyMode[] = [1, 10, 'max'];
  const head = `<div class="row-head"><span>골드로 영웅을 강화하세요</span><div class="seg">${modes
    .map((m) => `<button data-action="mode" data-mode="${m}" class="${buyMode === m ? 'on' : ''}">${m === 'max' ? 'MAX' : 'x' + m}</button>`)
    .join('')}</div></div>`;
  const rows = STATS.map((d) => {
    const lv = s.statLevels[d.id];
    if (s.bestStage < d.unlockStage) {
      return `<div class="row locked"><b class="ico">🔒</b><div class="meta"><b>${d.name}</b><small>스테이지 ${stageInfo(d.unlockStage).label} 도달 시 해금</small></div></div>`;
    }
    const maxed = lv >= d.maxLevel;
    let count = buyMode === 'max' ? affordableLevels(d.id, lv, s.gold) : Math.min(buyMode, d.maxLevel - lv);
    if (buyMode === 'max' && count === 0) count = 1;
    const cost = maxed ? Big.ZERO : statCostN(d.id, lv, Math.max(1, count));
    const can = !maxed && s.gold.gte(cost);
    return `<div class="row">
      <b class="ico">${STAT_ICONS[d.id]}</b>
      <div class="meta"><b>${d.name} <em>Lv.${lv}</em></b><small>${statValueText(d.id)}</small></div>
      <button class="buy ${can ? '' : 'off'}" data-action="stat" data-id="${d.id}" ${maxed ? 'disabled' : ''}>
        ${maxed ? 'MAX' : `<span>+${Math.max(1, count)}</span><span class="cost">🪙 ${cost.format()}</span>`}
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
      return `<div class="row locked"><b class="ico">🔒</b><div class="meta"><b>${d.name}</b><small>스테이지 ${stageInfo(d.unlockStage).label} 도달 시 해금</small></div></div>`;
    }
    const cost = skillCost(d.id, lv);
    const can = s.gold.gte(cost);
    const effect =
      d.id === 'rage'
        ? `${d.buffDuration}초간 공격력 x${(1.5 + 0.1 * Math.max(0, lv - 1)).toFixed(1)}`
        : `피해 ${skillDamage({ ...s, skillLevels: { ...s.skillLevels, [d.id]: Math.max(1, lv) } }, h, d.id).format()}${d.hits > 1 ? ` x${d.hits}` : ''}`;
    return `<div class="row">
      <b class="ico">${SKILL_ICONS[d.id]}</b>
      <div class="meta"><b>${d.name} <em>${lv > 0 ? 'Lv.' + lv : '미습득'}</em></b><small>${d.desc} · ${effect} · 쿨 ${d.cooldown}s</small></div>
      <button class="buy ${can ? '' : 'off'}" data-action="skill" data-id="${d.id}">
        <span>${lv > 0 ? '강화' : '습득'}</span><span class="cost">🪙 ${cost.format()}</span>
      </button>
    </div>`;
  }).join('');
}

function gearName(k: GearKey): string {
  const kind = k.type === 'weapon' ? '검' : '갑옷';
  return `${RARITY_NAMES[k.rarity]} ${kind} ${k.tier + 1}`;
}

function gearCard(id: string, compact = false): string {
  const k = parseGearId(id);
  const g = store.state.gear[id];
  const eq = store.state.equipped[k.type] === id;
  const canLv = g && g.copies >= gearLevelUpCost(g.level) && g.level < GEAR.maxLevel;
  return `<button class="gear r${k.rarity} ${eq ? 'eq' : ''}" data-action="gear" data-id="${id}" style="--rc:${RARITY_COLORS[k.rarity]}">
    <span class="gi">${k.type === 'weapon' ? '🗡️' : '🛡️'}</span>
    <span class="gt">${k.tier + 1}</span>
    ${g ? `<span class="gl">Lv.${g.level}</span>` : ''}
    ${!compact && g ? `<span class="gc ${canLv ? 'up' : ''}">${g.copies}/${gearLevelUpCost(g.level)}</span>` : ''}
    ${eq ? '<span class="geq">E</span>' : ''}
  </button>`;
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
      <button class="buy ${s.gems >= GEAR.drawCostGem ? '' : 'off'}" data-action="draw" data-n="1"><span>1회</span><span class="cost">💎 ${GEAR.drawCostGem}</span></button>
      <button class="buy gold ${s.gems >= GEAR.draw10CostGem ? '' : 'off'}" data-action="draw" data-n="10"><span>10회</span><span class="cost">💎 ${GEAR.draw10CostGem}</span></button>
    </div>
  </div>
  <div class="gsum"><span>🗡️ 공격력 +${sum('weapon')}%</span><span>🛡️ 체력 +${sum('armor')}%</span><button class="mini" data-action="equipbest">최고 장착</button></div>`;
  if (owned.length === 0) return head + `<p class="empty">아직 장비가 없어요. 보스를 잡고 💎를 모아 소환해 보세요!</p>`;
  return head + `<div class="ggrid">${owned.map((id) => gearCard(id)).join('')}</div>`;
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
    case 'stat': {
      const id = el.dataset.id as StatId;
      const n = buyMode === 'max' ? Infinity : buyMode;
      if (upgradeStat(s, id, n) > 0) pulse(el);
      else shake(el);
      break;
    }
    case 'skill':
      if (learnSkill(s, el.dataset.id as SkillId)) pulse(el);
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
    case 'gear':
      showGearDetail(el.dataset.id!);
      break;
  }
  store.changed();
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
  openModal(`<h3 style="color:${RARITY_COLORS[k.rarity]}">${gearName(k)}</h3>
    <div class="detail">${gearCard(id, true)}
      <ul><li>레벨 <b>${g.level}</b> / ${GEAR.maxLevel}</li><li>보유 효과 ${stat} <b>+${owned}%</b></li><li>장착 효과 ${stat} <b>+${equip}%</b></li><li>중복 보유 <b>${g.copies}</b>개</li></ul>
    </div>
    <div class="mbtns">
      <button class="buy ${g.copies >= need && g.level < GEAR.maxLevel ? '' : 'off'}" data-action="gearup" data-id="${id}"><span>강화</span><span class="cost">중복 ${need}개</span></button>
      <button class="buy gold" data-action="equip" data-id="${id}" ${eq ? 'disabled' : ''}><span>${eq ? '장착 중' : '장착'}</span></button>
    </div>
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
  openModal(`<h3>방치 보상</h3>
    <p class="idle-time">${fmtDuration(r.seconds)} 동안 뚜비가 사냥했어요</p>
    <div class="idle-rw"><span>🪙 ${r.gold.format()}</span><span>💎 ${r.gems}</span></div>
    <small class="hint">최대 12시간까지 쌓여요</small>
    <button class="buy wide gold" data-action="claim">받기</button>`);
}

export function showSettings(): void {
  openModal(`<h3>설정</h3><p>저장은 이 브라우저에 자동으로 돼요.</p>
    <button class="buy wide off" data-action="reset">처음부터 다시 하기</button>
    <button class="link" data-action="close">닫기</button>`);
}
