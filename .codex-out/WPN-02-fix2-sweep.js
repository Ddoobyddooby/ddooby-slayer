// ego-browser nodejs < .codex-out/WPN-02-fix2-sweep.js  (dev server on :5199)
// 1px height sweep 720..900 at 412 and 360 wide: .glist height must never shrink as the viewport grows.
const task = await taskSpace("WPN-02 fix2 sweep");
const page = task.page("p1");
const wait = (ms) => new Promise(r => setTimeout(r, ms));
await page.goto("http://localhost:5199/package.json");
await page.evaluate(() => {
  const g = {}; let n = 0;
  for (const f of ['sword','staff','claw']) for (let r = 0; r < 5; r++) for (let t = 0; t < 2; t++) { g[`weapon:${f}:${r}:${t}`] = { level: 1 + (n % 9), copies: n % 5 }; n++; }
  for (let r = 0; r < 5; r++) g[`armor:${r}:0`] = { level: 1 + r, copies: r % 3 };
  localStorage.setItem('ddooby-slayer-save-v1', JSON.stringify({ version:1, gold:[2.5,8], gems:900, stage:11, bestStage:11, stageKills:5, gear: g, equipped: {weapon:'weapon:sword:4:1', armor:'armor:3:0'}, lastSeen: Date.now(), totalKills: 900 }));
});
for (const w of [412, 360]) {
  await page.cdp("Emulation.setDeviceMetricsOverride", { width: w, height: 800, deviceScaleFactor: 1, mobile: true });
  await page.goto("http://localhost:5199/");
  await wait(1800);
  await page.evaluate(() => document.querySelector('#tabs [data-tab="gear"]').click());
  await wait(400);
  const rows = [];
  for (let h = 720; h <= 900; h++) {
    await page.cdp("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: true });
    await wait(60);
    rows.push([h, await page.evaluate(() => {
      const l = document.querySelector('.glist'); const lr = l.getBoundingClientRect(); const c = l.querySelector('.gear'); const ch = c ? c.getBoundingClientRect() : null;
      const ov = (a, b) => { const x = a.getBoundingClientRect(), y = b.getBoundingClientRect(); return x.left < y.right && y.left < x.right && x.top < y.bottom && y.top < x.bottom; };
      const left = [...document.querySelectorAll('.gleft .gslot, .gleft .gsum2 span, .gleft .gnote')];
      let lap = 0; for (let i = 0; i < left.length; i++) for (let j = i + 1; j < left.length; j++) if (ov(left[i], left[j])) lap++;
      return [Math.round(lr.height * 10) / 10, ch && ch.bottom <= lr.bottom + 0.5 ? 1 : 0, lap, document.documentElement.scrollWidth];
    })]);
  }
  let drops = [], minList = 1e9, noRow = [], laps = 0, wide = 0;
  rows.forEach(([h, [list, row, lap, dw]], i) => { minList = Math.min(minList, list); if (!row) noRow.push(h); laps += lap; if (dw > w) wide++; if (i && list < rows[i - 1][1][0] - 0.01) drops.push([h, rows[i - 1][1][0], list]); });
  const at = (h) => rows.find((r) => r[0] === h)[1][0];
  console.log(JSON.stringify({ w, drops, minList, noFullRow: noRow.length ? [noRow[0], noRow.at(-1), noRow.length] : 0, leftOverlaps: laps, hScroll: wide, sample: { 720: at(720), 760: at(760), 798: at(798), 799: at(799), 800: at(800), 754: at(754), 755: at(755), 860: at(860), 900: at(900) } }));
}
await task.finish({ keep: [] });
