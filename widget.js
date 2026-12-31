// Project 1M widget for the Scriptable app. Name this script Project1M.
// The web app opens this script with the latest numbers. They are kept on this phone only.
const FILE = "project-1m-widget.json";
const GROUND = "#1C1C1E", WELL = "#2C2C2E", INK = "#FFFFFF", UP = "#30D158", DOWN = "#FF453A", RINGS = ["#FFFFFF", "#AEAEB2", "#76767C"];
const C = (hex, a = 1) => new Color(hex, a);
const GRAY = () => C(INK, 0.65), TRACK = () => C(INK, 0.14);

/* ---------- numbers ---------- */
const DAY = 86400000;
const dayAt = (y, m, d) => Date.UTC(y, m - 1, d) / DAY;
const dayOf = s => { const m = /^(\d{4})-?(\d\d)-?(\d\d)$/.exec(String(s)); return m ? dayAt(+m[1], +m[2], +m[3]) : NaN; };
const todayN = () => { const n = new Date(); return dayAt(n.getFullYear(), n.getMonth() + 1, n.getDate()); };
const keyOf = n => new Date(n * DAY).toISOString().slice(0, 10);
const weekday = n => new Date(n * DAY).getUTCDay();
const num = v => { const n = Number(v); return isFinite(n) ? n : 0; };
const group = n => String(Math.round(Math.abs(n))).replace(/\B(?=(\d{3})+$)/g, ",");
const gbp = v => "£" + group(v);
const signed = v => (v < 0 ? "−" : "+") + gbp(v);
const CLOSED = ["2027-01-01", "2027-01-18", "2027-02-15", "2027-03-26", "2027-05-31", "2027-06-18", "2027-07-05", "2027-09-06", "2027-11-25", "2027-12-24"].map(dayOf); // NYSE full closures
const isTrading = n => { const w = weekday(n); return w > 0 && w < 6 && !CLOSED.includes(n); };

// "20270104:100,20270105:-50" -> { "2027-01-04": 100, ... }
const unpack = s => { const o = {}; String(s || "").split(",").forEach(p => { const [d, v] = p.split(":"), n = dayOf(d); if (isFinite(n)) o[keyOf(n)] = num(v); }); return o; };

function plan(d, today) {
  const saved = dayOf(d.d), deadline = dayOf(d.dl);
  if (!isFinite(saved) || !isFinite(deadline)) return { short: "£1M", unit: "", tiny: "£1M", head: "Project 1M", year: "Tap Update widget in the app", target: 0, credit: 0 };
  if (d.left <= 0) return { short: "Done", unit: "", tiny: "Done", head: "£1M reached", year: "You did it", target: 0, credit: 0 };
  let days = 0; for (let x = today; x <= deadline; x++) if (isTrading(x)) days++;
  if (!days) return { short: gbp(d.left), unit: "short", tiny: "End", head: gbp(d.left) + " short", year: "Deadline passed", target: 0, credit: 0 };
  // Money made since the last trading day counts: at the weekend it comes off the next trading day, and still does on that day.
  const inDay = x => { if (x > today || x < today - 10) return false; for (let y = x; y < today; y++) if (isTrading(y)) return false; return true; };
  let credit = inDay(saved) ? d.made : 0;
  for (const k of Object.keys(d.money)) { const x = dayOf(k); if (x !== saved && inDay(x)) credit += d.money[k]; }
  const target = Math.ceil((d.left + credit) / days), togo = Math.max(0, Math.ceil(target - credit)), open = isTrading(today);
  const age = today - saved, year = age > 3 ? "Numbers " + age + " days old" : gbp(d.left) + " left to £1M";
  const tiny = togo < 1000 ? gbp(togo) : "£" + (togo / 1000).toFixed(1).replace(".0", "") + "K";
  if (togo) return { target, credit, year, short: gbp(togo), tiny, unit: "left", head: gbp(togo) + (open ? " left today" : " left") };
  let next = today; while (!isTrading(next)) next++;
  const name = open ? "Today" : ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][weekday(next)];
  return { target, credit, year, short: "Done", tiny: "Done", unit: open ? "today" : "for " + name.slice(0, 3), head: name + "’s target hit" };
}
function view(d, today = todayN()) {
  const fresh = d.d === keyOf(today), p = plan(d, today), made = fresh ? d.made : 0, hd = fresh ? d.hd : 0, pg = fresh ? d.pg : 0;
  const clamp = x => Math.max(0, Math.min(1, x));
  const rings = [p.target > 0 ? clamp(p.credit / p.target) : 0, d.ht ? clamp(hd / d.ht) : 0, clamp(pg / d.goal)];
  return { p, made, hd, ht: d.ht, pg, goal: d.goal, rings, score: Math.round((isTrading(today) ? (rings[0] + rings[1] + rings[2]) / 3 : (rings[1] + rings[2]) / 2) * 100), money: d.money, pages: d.pages, today };
}

/* ---------- saving ---------- */
const fm = FileManager.local(), path = fm.joinPath(fm.documentsDirectory(), FILE);
const clean = o => ({ d: String(o.d || ""), dl: String(o.dl || "2027-12-31"), left: num(o.left), made: num(o.made), hd: num(o.hd), ht: num(o.ht), pg: num(o.pg), goal: num(o.goal) || 10, money: o.money || {}, pages: o.pages || {} });
function load() { try { return clean(JSON.parse(fm.readString(path))); } catch (e) { return clean({}); } }

/* ---------- drawing ---------- */
function canvas(w, h) { const c = new DrawContext(); c.size = new Size(w, h); c.opaque = false; c.respectScreenScale = true; return c; }
function arc(c, x, y, r, lw, k, color) {
  c.setStrokeColor(TRACK()); c.setLineWidth(lw); c.strokeEllipse(new Rect(x - r, y - r, r * 2, r * 2));
  if (!(k > 0)) return;
  c.setFillColor(C(color)); const steps = Math.max(2, Math.ceil(k * 240));
  for (let i = 0; i <= steps; i++) { const a = -Math.PI / 2 + Math.PI * 2 * k * i / steps; c.fillEllipse(new Rect(x + Math.cos(a) * r - lw / 2, y + Math.sin(a) * r - lw / 2, lw, lw)); }
}
function ringSet(size, v, lw) { const c = canvas(size, size); v.rings.forEach((k, i) => arc(c, size / 2, size / 2, size / 2 - lw / 2 - i * (lw + 2), lw, k, RINGS[i])); return c.getImage(); }
function oneRing(size, k, lw, color) { const c = canvas(size, size); arc(c, size / 2, size / 2, size / 2 - lw / 2, lw, k, color); return c.getImage(); }
function heat(v, mode, width) {
  const weeks = 26, src = mode === "pages" ? v.pages : v.money, pitch = width / (weeks + (weeks - 1) * 0.3), step = pitch * 1.3, top0 = 20;
  const first = v.today - weekday(v.today) - 7 * (weeks - 1), top = Math.max(1, ...Object.values(src).map(Math.abs)), c = canvas(width, top0 + step * 7);
  c.setFont(Font.systemFont(12)); c.setTextColor(C(INK, 0.5));
  let lastX = -99;
  for (let w = 0; w < weeks; w++) {
    const m = new Date((first + w * 7) * DAY), q = new Date((first + w * 7 - 7) * DAY), x = w * step;
    if ((w === 0 ? m.getUTCDate() <= 7 : m.getUTCMonth() !== q.getUTCMonth()) && x + 28 < width && x - lastX > 28) { lastX = x; c.drawText(["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m.getUTCMonth()], new Point(x, 0)); }
    for (let r = 0; r < 7; r++) {
      const n = first + w * 7 + r; if (n > v.today) continue;
      const val = src[keyOf(n)] || 0, level = [0.3, 0.52, 0.76, 1][Math.min(3, Math.floor(Math.abs(val) / top * 3.999))];
      const p = new Path(); p.addRoundedRect(new Rect(x, top0 + r * step, pitch, pitch), pitch * 0.25, pitch * 0.25);
      c.addPath(p); c.setFillColor(val === 0 ? TRACK() : C(val < 0 ? DOWN : mode === "pages" ? INK : UP, level)); c.fillPath();
      if (n === v.today) { const o = new Path(); o.addRoundedRect(new Rect(x + 0.6, top0 + r * step + 0.6, pitch - 1.2, pitch - 1.2), pitch * 0.22, pitch * 0.22); c.addPath(o); c.setStrokeColor(C(INK)); c.setLineWidth(1.2); c.strokePath(); }
    }
  }
  return c.getImage();
}

/* ---------- layout ---------- */
function text(s, str, font, color = C(INK), scale = 0.7) { const t = s.addText(String(str)); t.font = font; t.textColor = color; t.lineLimit = 1; t.minimumScaleFactor = scale; return t; }
const semi = n => Font.semiboldSystemFont(n), reg = n => Font.systemFont(n), bold = n => Font.boldSystemFont(n);
function column(s, gap = 0) { const c = s.addStack(); c.layoutVertically(); c.spacing = gap; return c; }
function row(s, gap = 0) { const r = s.addStack(); r.centerAlignContent(); r.spacing = gap; return r; }
function pic(s, img, w, h = w) { const i = s.addImage(img); i.imageSize = new Size(w, h); return i; }
const today$ = v => signed(v.made) + " today";
const habits$ = v => v.ht ? v.hd + " of " + v.ht : "None set";
const pages$ = v => v.pg + " of " + v.goal + " pages";

function header(w, v) {
  const h = row(w, 8), l = column(h);
  text(l, v.p.head, semi(17)); text(l, v.p.year, reg(13), GRAY());
  h.addSpacer(); text(h, "Score", reg(13), GRAY()); text(h, v.score + "%", bold(28));
}
function small(w, v) {
  const h = row(w); text(h, "Today", semi(15), GRAY()); h.addSpacer(); text(h, v.score + "%", bold(26));
  w.addSpacer(); const r = row(w); r.addSpacer(); pic(r, ringSet(48, v, 5), 48); r.addSpacer(); w.addSpacer();
  text(w, v.p.head, semi(16), C(INK), 0.6); text(w, v.p.year, reg(12), GRAY(), 0.6);
}
function medium(w, v) {
  header(w, v); w.addSpacer();
  const b = row(w, 20); pic(b, ringSet(80, v, 8), 80); const l = column(b, 9);
  [["Money", today$(v), v.made < 0 ? DOWN : INK], ["Habits", habits$(v), INK], ["Reading", pages$(v), INK]].forEach(([n, val, col], i) => {
    const r = row(l, 8), dot = r.addStack(); dot.size = new Size(8, 8); dot.cornerRadius = 4; dot.backgroundColor = C(RINGS[i]);
    const box = r.addStack(); box.size = new Size(54, 0); text(box, n, reg(13), GRAY()); box.addSpacer(); text(r, val, semi(13), C(col));
  });
  b.addSpacer();
}
function large(w, v, mode, W) {
  header(w, v); w.addSpacer(14);
  const month = keyOf(v.today).slice(0, 7), green = Object.keys(v.money).filter(k => k.startsWith(month) && v.money[k] > 0).length, tw = (W - 8) / 2;
  const cell = (r, img, n, val, col = INK) => { const t = row(r, 10); t.size = new Size(tw, 50); t.backgroundColor = C(WELL); t.cornerRadius = 12; t.setPadding(0, 10, 0, 8); pic(t, img, 26); const l = column(t, 2); text(l, n, reg(13), GRAY()); text(l, val, semi(13), C(col)); t.addSpacer(); };
  const tick = () => { const s = SFSymbol.named("calendar"); s.applyFont(Font.systemFont(20)); return s.image; };
  const a = row(w, 8); cell(a, oneRing(26, v.rings[0], 4, RINGS[0]), "Money", today$(v), v.made < 0 ? DOWN : INK); cell(a, oneRing(26, v.rings[1], 4, RINGS[1]), "Habits", habits$(v));
  w.addSpacer(8);
  const b = row(w, 8); cell(b, oneRing(26, v.rings[2], 4, RINGS[2]), "Reading", pages$(v)); cell(b, tick(), "This month", green + (green === 1 ? " green day" : " green days"));
  w.addSpacer(); const t = row(w); text(t, "Your days", semi(17)); t.addSpacer(); text(t, mode === "pages" ? "Pages" : "Money", reg(13), GRAY());
  w.addSpacer(8); const hh = 20 + W / (26 + 25 * 0.3) * 1.3 * 7; pic(w, heat(v, mode, W), W, hh); w.addSpacer();
}
function lock(w, v, fam) {
  if (fam === "accessoryInline") { w.addText(v.p.head); return; }
  if (fam === "accessoryCircular") {
    // A ring that fills with today's target, short number inside.
    const c = canvas(72, 72); arc(c, 36, 36, 32, 7, v.rings[0], INK); c.setFont(semi(v.p.tiny.length > 4 ? 17 : 20)); c.setTextColor(C(INK)); c.setTextAlignedCenter(); c.drawTextInRect(v.p.tiny, new Rect(6, v.p.tiny.length > 4 ? 26 : 24, 60, 28));
    w.setPadding(0, 0, 0, 0); pic(w, c.getImage(), 72).centerAlignImage(); return;
  }
  const r = w.addStack(); r.bottomAlignContent(); r.spacing = 4; text(r, v.p.short, semi(28), C(INK), 0.6); if (v.p.unit) text(r, v.p.unit, reg(13), GRAY());
  text(w, v.p.year.replace(" left", ""), reg(13), GRAY());
}
function build(fam, mode, v) {
  const w = new ListWidget(); fam = fam || "small";
  const next = new Date(), mid = new Date(next.getFullYear(), next.getMonth(), next.getDate() + 1, 0, 0, 5);
  w.refreshAfterDate = new Date(Math.min(Date.now() + 15 * 60000, mid.getTime()));
  if (fam.startsWith("accessory")) { lock(w, v, fam); return w; }
  w.backgroundColor = C(GROUND);
  const s = Device.screenSize(), sw = Math.min(s.width, s.height), W = (sw >= 428 ? 364 : sw >= 414 ? 360 : sw >= 390 ? 338 : sw >= 375 ? 329 : 292) - 36;
  fam === "small" ? w.setPadding(14, 14, 14, 14) : w.setPadding(16, 18, 16, 18);
  if (fam === "small") small(w, v); else if (fam === "medium") medium(w, v); else large(w, v, mode, W);
  return w;
}

/* ---------- run ---------- */
const q = args.queryParameters || {};
if (!config.runsInWidget && !config.runsInAccessoryWidget && q.v === "1") {
  const first = !fm.fileExists(path);
  fm.writeString(path, JSON.stringify(clean({ ...q, money: unpack(q.money), pages: unpack(q.pages) })));
  const a = new Alert(); a.title = "Widget updated"; a.message = view(load()).p.head + (first ? "\nNow add a Scriptable widget to your Home Screen and pick this script." : ""); a.addAction("OK"); await a.present();
} else {
  const mode = /page/i.test(String(args.widgetParameter || "")) ? "pages" : "money", v = view(load());
  if (config.runsInWidget || config.runsInAccessoryWidget) Script.setWidget(build(config.widgetFamily, mode, v));
  else await build("medium", mode, v).presentMedium();
}
Script.complete();
