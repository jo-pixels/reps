const KEY = "reps-v1", DN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], $ = (s) => document.querySelector(s);
const pad = (n) => String(n).padStart(2, "0"), key = (d) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()), today = () => key(new Date());
const noon = (k) => new Date(k + "T12:00:00"), uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
let db = { routines: [], logs: [], schedules: [], equipment: [] }, canSave = true, view = "today", draft = null, seen = today();
try {
  const s = localStorage.getItem(KEY);
  if (s) db = JSON.parse(s);
} catch (e) {
  canSave = false;
}
db.equipment ||= [];
function norm(x, done) {
  if (!x.rows) {
    const n = Math.min(Math.max(parseInt(x.sets) || 1, 1), 30);
    x.rows = Array.from({ length: n }, () => ({ reps: x.reps || "", weight: x.weight || "", done }));
    delete x.sets;
    delete x.reps;
    delete x.weight;
  }
}
function metricDefault() {
  db.routines.forEach((w) => w.ex.forEach((x) => norm(x, false)));
  db.logs.forEach((w) => w.ex.forEach((x) => norm(x, true)));
  db.unit ||= "kg";
  [...db.routines, ...db.logs].forEach((w) => w.ex.forEach((x) => x.unit ||= db.unit));
}
metricDefault();
const BASE = "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/";
let lib = null, libError = false, loading = false, picking = false, q = "", muscle = "", gearF = "", mine = db.mine ?? true, limit = 20;
const eq = (x) => x.equipment || "unspecified";
async function loadLib() {
  if (lib || loading) return;
  loading = true;
  libError = false;
  try {
    const r = await fetch(BASE + "dist/exercises.json");
    if (!r.ok) throw 0;
    lib = await r.json();
  } catch (e) {
    libError = true;
  }
  loading = false;
  render();
}
const pic = (p) => `<img crossorigin="anonymous" loading="lazy" alt="" src="${esc(BASE + "exercises/" + p)}">`;
const wait = () => libError ? '<p>Could not load exercises. Check your connection.</p><button data-a="retry">Try again</button>' : '<p class="mute">Loading exercises…</p>';
const unitOf = (x) => x.unit || db.unit;
function weight(x, w) {
  const n = Number(w);
  if (!w || !db.unit || unitOf(x) === db.unit || !isFinite(n)) return w;
  return String(Math.round((db.unit === "kg" ? n * 0.45359237 : n / 0.45359237) * 10) / 10);
}
const inUnit = (x) => ({ ...x, rows: x.rows.map((t) => ({ ...t, weight: weight(x, t.weight), done: false })), ...db.unit && { unit: db.unit } });
function units() {
  return `<div class="card"><h2>Weight units</h2><label class="chip"><input type="radio" name="unit" value="kg"${db.unit === "kg" ? " checked" : ""}>Metric (kg)</label><label class="chip"><input type="radio" name="unit" value="lb"${db.unit === "lb" ? " checked" : ""}>Imperial (lb)</label><p class="mute">Metric is the default. Switching converts your saved weights.</p></div>`;
}
let level = "", filtersOpen = false;
function results() {
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean), hits = (x) => terms.filter((t) => x.name.toLowerCase().includes(t)).length;
  const base = lib.filter((x) => (!mine || x.equipment === "body only" || db.equipment.includes(eq(x))) && (!gearF || eq(x) === gearF) && (!level || x.level === level) && (!terms.length || hits(x))).sort((a, b) => hits(b) - hits(a));
  const main = base.filter((x) => !muscle || x.primaryMuscles.includes(muscle));
  const also = muscle ? base.filter((x) => !x.primaryMuscles.includes(muscle) && x.secondaryMuscles?.includes(muscle)) : [];
  const list = [...main, ...also];
  const card = (x) => `<div class="card"><h2>${esc(x.name)}</h2><div class="pics">${x.images.slice(0, 2).map(pic).join("")}</div><small>${esc([eq(x), x.primaryMuscles.join(", "), x.level].filter(Boolean).join(" · "))}</small>
<details><summary>How to do it</summary><ol>${x.instructions.map((t) => `<li>${esc(t)}</li>`).join("")}</ol></details>
${x.secondaryMuscles?.length ? `<details><summary>Secondary muscles</summary><p>${esc(x.secondaryMuscles.join(", "))}</p></details>` : ""}
${picking ? `<button class="main" data-a="pick" data-id="${esc(x.id)}">Add to workout</button>` : ""}</div>`;
  return `<p class="mute">${list.length} exercises${!list.length && mine ? ". Try turning off “Only my equipment and bodyweight”." : ""}</p>` + list.slice(0, limit).map((x, i) => (also.length && i === main.length ? `<h2>Also works ${esc(muscle)}</h2>` : "") + card(x)).join("") + (list.length > limit ? '<button class="main" data-a="more">Show more</button>' : "");
}
function library() {
  const back = picking ? '<button data-a="back">Back to workout</button>' : "";
  if (!lib) {
    if (!libError) loadLib();
    return `<div class="card">${back}${wait()}</div>`;
  }
  const select = (id, label, values, current) => `<select id="${id}" aria-label="${label}"><option value="">${label}</option>${[...new Set(values)].filter(Boolean).map((v) => `<option${v === current ? " selected" : ""}>${esc(v)}</option>`).join("")}</select>`;
  return `<div class="card">${back || "<small>To add exercises, open a routine or log and tap Browse exercises.</small>"}<input id="q" type="search" placeholder="Search exercises" value="${esc(q)}">
<label class="chip switch"><input type="checkbox" role="switch" id="mine"${mine ? " checked" : ""}>Only my equipment and bodyweight</label>
<details id="filters"${filtersOpen ? " open" : ""}><summary>Filters</summary>${select("muscle", "All muscles", lib.flatMap((x) => x.primaryMuscles).sort(), muscle)}${select("gearf", "All equipment types", lib.map(eq).sort(), gearF)}${select("level", "All levels", ["beginner", "intermediate", "expert"], level)}</details><button class="link" id="clearf">Clear all filters</button></div><div id="results">${results()}</div>`;
}
function gear() {
  if (!lib) {
    if (!libError) loadLib();
    return `<div class="card">${wait()}</div>`;
  }
  return `<div class="card"><h2>My equipment</h2><p class="mute">Tick what you own. Bodyweight is always included.</p>${[...new Set(lib.map(eq))].filter((n) => n !== "body only").sort().map((n) => `<label class="chip"><input type="checkbox" data-eq="${esc(n)}"${db.equipment.includes(n) ? " checked" : ""}>${esc(n)}</label>`).join("")}</div>`;
}
let sayTimer = 0;
function say(t) {
  $("#msg").textContent = t;
  clearTimeout(sayTimer);
  sayTimer = setTimeout(() => $("#msg").textContent = "", 4e3);
}
function save() {
  try {
    if (!canSave) throw 0;
    localStorage.setItem(KEY, JSON.stringify(db));
  } catch (e) {
    say("Could not save on this device. Export a backup now.");
  }
}
navigator.storage?.persist?.();
const restOn = (k) => ([...db.schedules].reverse().find((s) => s.from <= k) || db.schedules[0] || { rest: [0, 3, 6] }).rest;
const isRest = (k) => restOn(k).includes(noon(k).getDay());
function streak() {
  const done = new Set(db.logs.map((l) => l.date));
  if (!done.size) return 0;
  const first = [...done].sort()[0], d = noon(today());
  let n = 0;
  for (let k = key(d); k >= first; d.setDate(d.getDate() - 1), k = key(d)) {
    if (done.has(k)) n++;
    else if (!isRest(k) && k !== today()) break;
  }
  return n;
}
let off = 0;
function runs() {
  const done = new Set(db.logs.map((l) => l.date)), run = new Set();
  if (!done.size) return { done, run };
  let chain = [];
  const flush = () => {
    while (chain.length && !done.has(chain.at(-1))) chain.pop();
    if (chain.filter((k) => done.has(k)).length > 1) chain.forEach((k) => run.add(k));
    chain = [];
  };
  for (let d = noon([...done].sort()[0]); key(d) <= today(); d.setDate(d.getDate() + 1)) {
    const k = key(d);
    if (done.has(k) || chain.length && isRest(k)) chain.push(k);
    else if (k !== today()) flush();
  }
  flush();
  return { done, run };
}
function calendar() {
  const n = new Date(), m = new Date(n.getFullYear(), n.getMonth() + off, 1, 12), { done, run } = runs(), lead = (m.getDay() + 6) % 7, len = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
  let h = ["M", "T", "W", "T", "F", "S", "S"].map((x) => `<b>${x}</b>`).join("") + "<span></span>".repeat(lead);
  for (let i = 1; i <= len; i++) {
    const d = new Date(m.getFullYear(), m.getMonth(), i, 12), k = key(d), col = (lead + i - 1) % 7;
    let c = "d";
    if (done.has(k)) c += " log";
    if (k === today()) c += " now";
    if (run.has(k)) {
      c += " run";
      const p = new Date(d), x = new Date(d);
      p.setDate(i - 1);
      x.setDate(i + 1);
      if (!col || i === 1 || !run.has(key(p))) c += " start";
      if (col === 6 || i === len || !run.has(key(x))) c += " end";
    }
    h += `<span class="${c}" aria-label="${d.toDateString()}${done.has(k) ? ", worked out" : ""}"><i>${done.has(k) && run.has(k) ? "🔥" : ""}</i></span>`;
  }
  return `<div class="mh"><button data-m="-1" aria-label="Previous month">‹</button>${m.toLocaleDateString(void 0, { month: "short", year: "numeric" })}<button data-m="1" aria-label="Next month">›</button></div><div class="cal">${h}</div>`;
}
function plan() {
  const t = today(), r = restOn(t), mon = noon(t);
  mon.setDate(mon.getDate() - (mon.getDay() + 6) % 7);
  const week = new Set(db.logs.filter((l) => l.date >= key(mon)).map((l) => l.date)).size, goal = 7 - r.length;
  $("#plan").innerHTML = `<div class="row"><h2>This week</h2><b>${week}/${goal} days</b></div><div class="bar${week >= goal ? " gold" : ""}"><i style="width:${Math.min(100, week / goal * 100)}%"></i></div><div class="days">${[1, 2, 3, 4, 5, 6, 0].map((d) => `<button data-id="${d}" class="${r.includes(d) ? "" : "on"}" aria-pressed="${!r.includes(d)}">${DN[d]}</button>`).join("")}</div><small>Filled days are workout days. Blank days are rest days.</small>`;
}
function head() {
  plan();
  const now = new Date(), end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1), left = end - now, t = today();
  const logged = db.logs.some((l) => l.date === t);
  $("#streak").innerHTML = `<div class="tiles"><div class="tile streak"><div class="ring"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44"/><circle class="left${!logged && !isRest(t) && left <= 216e5 && streak() ? " risk" : ""}" style="animation-delay:-${Date.now() % 3e3}ms" cx="50" cy="50" r="44" pathLength="100" stroke-dasharray="${logged || isRest(t) ? 100 : left / 864e5 * 100} 100"/></svg><b>${streak()}</b>${bestStreak() > streak() ? `<small class="best">best ${bestStreak()}</small>` : ""}</div>${!logged && !isRest(t) && left <= 216e5 && streak() ? '<span class="mute">resets at midnight</span>' : ""}</div><div class="tile">${calendar()}</div></div>
`;
}
const exRows = (list, log) => list.map((x, i) => `<div class="ex" data-i="${i}"><div class="top"><button data-a="fold" aria-label="Show or hide sets" aria-expanded="${!x.closed}">${x.closed ? "›" : "⌄"}</button>${x.img ? `<img class="thumb" crossorigin="anonymous" alt="" src="${esc(BASE + "exercises/" + x.img)}">` : ""}<input data-f="name" placeholder="Exercise name" aria-label="Exercise name" value="${esc(x.name)}"></div>
<div class="sub"><span class="mute">${esc([x.muscle, x.equipment].filter(Boolean).join(" · "))}</span><span><button class="trash" data-a="up" aria-label="Move exercise up">↑</button><button class="trash" data-a="down" aria-label="Move exercise down">↓</button><button class="trash" data-a="delx" aria-label="Remove exercise">🗑</button></span></div>${log ? lastTime(x) : ""}
${x.closed ? "" : x.rows.map((t, n) => `<div class="set${log && t.done ? " done" : ""}" data-s="${n}"><b>Set ${n + 1}</b><input data-f="reps" inputmode="numeric" aria-label="Reps" value="${esc(t.reps)}">reps<input data-f="weight" inputmode="decimal" aria-label="Weight" value="${esc(t.weight)}">${db.unit}${log ? `<input type="checkbox" data-f="done" aria-label="Set done"${t.done ? " checked" : ""}>` : ""}</div>`).join("") + (x.rows.length > 1 ? '<span class="hint">Swipe last set to delete</span>' : "") + '<button class="addset" data-a="addset">+ Add Set</button>'}</div>`).join("");
const editor = (title, btn, act) => `<div class="card"><h2>${title}</h2>${act === "savelog" ? `<label>Date<input type="date" id="ldate" max="${today()}" value="${draft.date || today()}"></label><p class="mute">${draft.date || today()}${draft.name ? "_Routine: " + esc(draft.name) : ""}</p>` : `<input id="dname" placeholder="Workout name" value="${esc(draft.name)}"><small>Pin to days (optional)</small><div class="pin">${[1, 2, 3, 4, 5, 6, 0].map((d) => `<button data-a="pin" data-id="${d}" class="${draft.days?.includes(d) ? "on" : ""}" aria-pressed="${!!draft.days?.includes(d)}">${DN[d]}</button>`).join("")}</div>`}${exRows(draft.ex, act === "savelog")}<button data-a="browse">Browse exercises</button> <button data-a="addx">Type your own</button>${act === "savelog" ? `<details${draft.note ? " open" : ""}><summary>+ Add note</summary><textarea id="note" rows="3" aria-label="Workout note">${esc(draft.note || "")}</textarea></details>` : ""}${act === "savelog" ? '<button class="main" data-a="progress">Save progress</button>' : ""}<button class="main" data-a="${act}">${btn}</button>${draft.id && act === "savelog" ? "" : '<button class="link" data-a="cancel">Cancel</button>'}</div>`;
const plain = (l) => l.name.replace(/^\d{4}-\d\d-\d\d(_(Routine: )?)?/, "");
function recent() {
  const l = db.logs.slice(-3).reverse();
  return `<div class="card"><div class="row"><h2>Recent</h2>${l.length ? '<button class="link" data-go="history">View all</button>' : ""}</div>${l.map((w) => `<div style="border-top:1px solid var(--line);padding:8px 0"><div class="row"><b>${noon(w.date).toLocaleDateString(void 0, { weekday: "short", month: "short", day: "numeric" })}${w.name.includes("_Routine: ") ? " · " + esc(plain(w)) : ""}</b><small>${w.ex.reduce((n, x) => n + x.rows.length, 0)} sets</small></div><div class="mute">${esc(w.ex.map((x) => x.name).join(", "))}</div></div>`).join("") || '<p class="mute">No workouts logged yet.</p>'}</div>`;
}
function sum(logs) {
  let sets = 0, reps = 0, w = 0, c = 0;
  logs.forEach((l) => l.ex.forEach((x) => x.rows.forEach((t) => {
    sets++;
    reps += Number(t.reps) || 0;
    const n = Number(weight(x, t.weight));
    if (n > 0) {
      w += n;
      c++;
    }
  })));
  return { sets, reps, avg: c ? Math.round(w / c * 10) / 10 : 0 };
}
function totals() {
  const from = noon(today());
  from.setDate(from.getDate() - 6);
  const t = sum(db.logs.filter((l) => l.date >= key(from) && l.date <= today()));
  return `<div class="stats"><small style="grid-column:1/-1">Past 7 days</small><div><b>${t.sets}</b><small>sets</small></div><div><b>${t.reps}</b><small>reps</small></div><div><b>${t.avg ? t.avg + " " + db.unit : "–"}</b><small>avg weight</small></div></div>`;
}
let range = "week";
function stats() {
  const now = noon(today()), mon = new Date(now);
  mon.setDate(mon.getDate() - (mon.getDay() + 6) % 7);
  const count = { week: 8, month: 12, year: 5 }[range];
  const start = (i) => {
    const b = i - count + 1;
    return range === "week" ? new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + 7 * b, 12) : range === "month" ? new Date(now.getFullYear(), now.getMonth() + b, 1, 12) : new Date(now.getFullYear() + b, 0, 1, 12);
  };
  const data = Array.from({ length: count }, (_, i) => {
    const d = start(i), a = key(d), z = key(start(i + 1));
    return { label: range === "week" ? d.getMonth() + 1 + "/" + d.getDate() : range === "month" ? d.toLocaleDateString(void 0, { month: "narrow" }) : String(d.getFullYear()), ...sum(db.logs.filter((l) => l.date >= a && l.date < z)) };
  });
  const chart = (title, f) => {
    const max = Math.max(1, ...data.map((d) => d[f]));
    return `<div class="card"><h2>${title}</h2><div class="chart">${data.map((d) => `<div aria-label="${d.label}: ${d[f]}"><small>${d[f] || ""}</small><i style="height:${d[f] / max * 100}px"></i><small>${d.label}</small></div>`).join("")}</div></div>`;
  };
  return `<div class="tabs" style="grid-template-columns:repeat(3,1fr)">${[["week", "Weekly"], ["month", "Monthly"], ["year", "Yearly"]].map(([v, n]) => `<button data-range="${v}"${v === range ? ' aria-current="page"' : ""}>${n}</button>`).join("")}</div>` + chart("Reps", "reps") + chart("Sets", "sets");
}
function saveLog() {
  const cancel = () => document.querySelector('#view [data-a="cancel"]')?.remove();
  const ex = draft.ex.filter((x) => x.name.trim()).map(({ closed, ...x }) => ({ ...x, unit: db.unit, rows: x.rows.map((t) => ({ ...t })) }));
  if (!ex.length) return false;
  const date = draft.date || today();
  draft.id ||= uid();
  const log = { note: (draft.note || "").trim(), id: draft.id, date, name: date + (draft.name ? "_Routine: " + draft.name : ""), ex };
  db.logs = db.logs.filter((l) => l.id !== log.id);
  db.logs.push(log);
  db.logs.sort((a, b) => a.date.localeCompare(b.date));
  save();
  head();
  cancel();
  return true;
}
function upNext() {
  const rs = db.routines;
  if (!rs.length) return "";
  const d = noon(today());
  if (db.logs.some((l) => l.date === today())) d.setDate(d.getDate() + 1);
  const free = rs.filter((r2) => !r2.days?.length), names = free.map((r2) => r2.name.trim()), last = [...db.logs].reverse().find((l) => names.includes(plain(l)));
  let r;
  for (let i = 0; i < 14 && !r; i++) {
    r = rs.find((x) => x.days?.includes(d.getDay()));
    if (!r && !isRest(key(d)) && free.length) r = free[last ? (names.indexOf(plain(last)) + 1) % free.length : 0];
    if (!r) d.setDate(d.getDate() + 1);
  }
  if (!r) return "";
  const tm = noon(today());
  tm.setDate(tm.getDate() + 1);
  const when = key(d) === today() ? "Today" : key(d) === key(tm) ? "Tomorrow" : d.toLocaleDateString(void 0, { weekday: "long" });
  return `<div class="card"><div class="row"><h2>Up next</h2><b>${when}</b></div><h2>${esc(r.name)}</h2>${r.ex.map((x) => `<div class="mute">${esc(x.name)}: ${x.rows.length} set${x.rows.length === 1 ? "" : "s"}</div>`).join("")}${when === "Today" ? `<button class="main" data-a="start" data-id="${r.id}">Start workout</button>` : ""}</div>`;
}
const views = {
  today: () => upNext() + recent(),
  log: () => draft ? editor("Log workout", "Save and close", "savelog") : `<div class="card"><h2>Log a workout</h2>${db.routines.map((r) => `<button class="main" data-a="start" data-id="${r.id}">${esc(r.name)}</button>`).join("")}<button class="main" data-a="start">Blank workout</button></div>`,
  routines: () => draft ? editor("Routine", "Save routine", "saveroutine") : `<div class="card"><h2>Routines</h2>${db.routines.map((r) => `<div class="row"><span>${esc(r.name)} <small>${r.ex.length} exercises</small></span><span><button class="link" data-a="edit" data-id="${r.id}">Edit</button><button class="link" data-a="delr" data-id="${r.id}">Delete</button></span></div>`).join("") || '<p class="mute">No routines yet. Make your first one.</p>'}<button class="main" data-a="new">New routine</button></div>`,
  history: () => [...db.logs].reverse().map((l) => `<div class="card"><div class="row"><h2>${esc(l.name)}</h2><small>${noon(l.date).toLocaleDateString()}</small></div>${l.note ? `<p style="white-space:pre-wrap">${esc(l.note)}</p>` : ""}${l.ex.map((x) => `<div><b>${esc(x.name)}</b>${x.rows.map((t, n) => `<div class="mute">Set ${n + 1}: ${esc(t.reps)} reps${t.weight ? " × " + esc(weight(x, t.weight)) + " " + db.unit : ""}${t.done ? " ✓" : ""}</div>`).join("")}</div>`).join("")}<button class="link" data-a="editlog" data-id="${l.id}">Edit</button><button class="link" data-a="dell" data-id="${l.id}">Delete</button></div>`).join("") || '<div class="card">No workouts logged yet.</div>',
  backup: () => `<div class="card"><h2>Backup</h2><p class="mute">Save a copy to your phone or computer. Clearing website data erases what's stored here.</p><p>Last exported: <b>${db.exportedOn ? noon(db.exportedOn).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "Not exported yet"}</b></p><button class="main" data-a="export">Export XML</button><p>Import a backup (replaces current data)</p><input type="file" id="file" accept=".xml,text/xml"></div>`
};
views.exercises = library;
views.equipment = gear;
views.stats = stats;
views.units = units;
const SUB = ["units", "equipment", "backup"], cap = (v) => v === "today" ? "Home" : v === "units" ? "Units" : v[0].toUpperCase() + v.slice(1);
views.settings = () => `<div class="card"><h2>Settings</h2>${SUB.map((v) => `<button class="item" data-go="${v}">${cap(v)}</button>`).join("")}</div>`;
function render() {
  head();
  $("#home").hidden = view !== "today" || picking;
  const tabs = view === "log" || view === "history" ? `<div class="tabs">${[["log", "New workout"], ["history", "Logbook"]].map(([v, n]) => `<button data-go="${v}"${v === view ? ' aria-current="page"' : ""}>${n}</button>`).join("")}</div>` : "";
  $("#view").innerHTML = picking ? library() : tabs + (SUB.includes(view) ? '<button class="link" data-go="settings">‹ Settings</button>' : "") + views[view]();
}
function drawer(open) {
  $("#nav").classList.toggle("open", open);
  $("#shade").classList.toggle("open", open);
  $("#menu").setAttribute("aria-expanded", open);
}
let parked = null;
function go(v) {
  const stay = ["log", "history"];
  if (!(stay.includes(v) && stay.includes(view))) {
    if (draft?.date) parked = draft;
    draft = null;
  }
  if (stay.includes(v) && !draft && parked) {
    draft = parked;
    parked = null;
  }
  view = v;
  picking = false;
  drawer(false);
  scrollTo(0, 0);
  $("#nav").innerHTML = ["today", "log", "routines", "exercises", "stats", "measurements", "settings"].map((n) => `<button data-v="${n}"${n === v || n === "settings" && SUB.includes(v) || n === "log" && v === "history" ? ' aria-current="page"' : ""}>${cap(n)}</button>`).join("");
  render();
}
$("#streak").onclick = (e) => {
  const v = e.target.dataset.m;
  if (v) {
    off += +v;
    head();
  }
};
$("#plan").onclick = (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const d = +b.dataset.id, s = new Set(restOn(today()));
  s.has(d) ? s.delete(d) : s.add(d);
  s.size > 6 ? say("Keep at least one workout day.") : setRest([...s]);
};
$("#menu").onclick = () => drawer(true);
$("#shade").onclick = () => drawer(false);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    drawer(false);
    $("#lb").hidden = true;
  }
});
$("#nav").onclick = (e) => {
  const v = e.target.dataset.v;
  if (v) go(v);
};
function setRest(rest) {
  const t = today();
  if (!db.schedules.length) db.schedules.push({ from: "0000-01-01", rest: restOn(t) });
  db.schedules = db.schedules.filter((s) => s.from !== t);
  db.schedules.push({ from: t, rest });
  save();
  render();
}
const blank = () => ({ name: "", rows: [1, 2, 3].map(() => ({ reps: "10", weight: "", done: false })) });
$("#view").oninput = (e) => {
  const t = e.target, f = t.dataset.f;
  if (t.id === "q") {
    q = t.value;
    limit = 20;
    $("#results").innerHTML = results();
    return;
  }
  if (t.id === "dname") draft.name = t.value;
  if (!f) return;
  const x = draft.ex[t.closest(".ex").dataset.i], row = t.closest(".set");
  if (!row) x[f] = t.value;
  else if (f === "done") {
    x.rows[row.dataset.s].done = t.checked;
    row.classList.toggle("done", t.checked);
    if (view === "log" && saveLog()) say("Progress saved");
  } else x.rows[row.dataset.s][f] = t.value;
};
let swipe = null;
$("#view").onpointerdown = (e) => {
  const row = e.target.closest(".set");
  swipe = row && e.target.tagName !== "INPUT" && draft && +row.dataset.s === draft.ex[row.closest(".ex").dataset.i].rows.length - 1 && row.dataset.s > 0 ? { row, x: e.clientX } : null;
};
$("#view").onpointermove = (e) => {
  if (swipe) swipe.row.style.transform = `translateX(${Math.min(0, e.clientX - swipe.x)}px)`;
};
$("#view").onpointerup = (e) => {
  if (!swipe) return;
  const { row, x } = swipe;
  swipe = null;
  if (e.clientX - x < -80) {
    draft.ex[row.closest(".ex").dataset.i].rows.pop();
    autosave();
    render();
  } else row.style.transform = "";
};
$("#view").onpointercancel = () => {
  if (swipe) swipe.row.style.transform = "";
  swipe = null;
};
$("#view").onclick = (e) => {
  if (e.target.dataset.range) {
    range = e.target.dataset.range;
    return render();
  }
  if (e.target.dataset.go) return go(e.target.dataset.go);
  const b = e.target.closest("[data-a]");
  if (!b) return;
  const a = b.dataset.a, id = b.dataset.id, r = db.routines.find((r2) => r2.id === id);
  if ((a === "delr" || a === "dell") && !b.dataset.sure) {
    b.dataset.sure = 1;
    b.textContent = "Tap again to delete";
    return;
  }
  if (a === "browse") {
    picking = true;
    limit = 20;
    render();
    return scrollTo(0, 0);
  }
  if (a === "back") picking = false;
  if (a === "retry") libError = false;
  if (a === "more") {
    limit += 20;
    return $("#results").innerHTML = results();
  }
  if (a === "pick") {
    const x = lib.find((x2) => x2.id === id);
    draft.ex = draft.ex.filter((e2) => e2.name.trim());
    draft.ex.push({ ...blank(), name: x.name, img: x.images[0] || "", muscle: x.primaryMuscles.join(", "), equipment: x.equipment || "" });
    picking = false;
    autosave();
    render();
    say("Added " + x.name);
    $("#view").querySelectorAll?.(".ex")[draft.ex.length - 1]?.scrollIntoView();
    return;
  }
  if (a === "start" && view !== "log") go("log");
  if (a === "new") draft = { name: "", ex: [blank()] };
  if (a === "start" || a === "edit") draft = r ? { ...structuredClone(r), ex: r.ex.map(inUnit) } : { name: "", ex: [blank()] };
  if (a === "start") {
    delete draft.id;
    delete draft.days;
    draft.date = today();
  }
  if (a === "fold" || a === "addset") {
    const x = draft.ex[b.closest(".ex").dataset.i];
    if (a === "fold") x.closed = !x.closed;
    else x.rows.push({ ...x.rows.at(-1) || { reps: "10", weight: "" }, done: false });
  }
  if (a === "up" || a === "down") {
    const i = Number(b.closest(".ex").dataset.i), j = a === "up" ? i - 1 : i + 1;
    if (draft.ex[j]) [draft.ex[i], draft.ex[j]] = [draft.ex[j], draft.ex[i]];
  }
  if (a === "addx") draft.ex.push(blank());
  if (a === "delx") draft.ex.splice(b.closest(".ex").dataset.i, 1);
  if (a === "cancel") {
    draft = null;
    picking = false;
  }
  if (["addset", "up", "down", "delx"].includes(a)) autosave();
  if (a === "progress" || a === "savelog") {
    if (!saveLog()) return say("Add at least one exercise.");
    say("Saved");
    if (a === "savelog") {
      draft = null;
      return go("today");
    }
  }
  if (a === "saveroutine") {
    const d = { id: draft.id || uid(), name: draft.name.trim(), days: draft.days || [], ex: draft.ex.filter((x) => x.name.trim()).map(({ closed, ...x }) => ({ ...x, unit: db.unit })) };
    if (!d.name || !d.ex.length) return say("Add a workout name and at least one exercise.");
    db.routines.forEach((r2) => {
      if (r2.id !== d.id && r2.days) r2.days = r2.days.filter((n) => !d.days.includes(n));
    });
    const i = db.routines.findIndex((r2) => r2.id === d.id);
    i < 0 ? db.routines.push(d) : db.routines[i] = d;
    draft = null;
    save();
    say("Saved");
  }
  if (a === "pin") {
    const n = +id;
    draft.days = draft.days?.includes(n) ? draft.days.filter((x) => x !== n) : [...draft.days || [], n];
  }
  if (a === "editlog") {
    const l = db.logs.find((l2) => l2.id === id);
    draft = { id: l.id,
      note: l.note, date: l.date, name: l.name === l.date ? "" : plain(l), ex: l.ex.map((x) => ({ ...x, unit: db.unit, rows: x.rows.map((t) => ({ ...t, weight: weight(x, t.weight) })) })) };
    view = "history";
    return go("log");
  }
  if (a === "dell" && draft?.id === id) draft = null;
  if (a === "delr") {
    db.routines = db.routines.filter((x) => x.id !== id);
    save();
  }
  if (a === "dell") {
    db.logs = db.logs.filter((x) => x.id !== id);
    save();
  }
  if (a === "export") return exportXML();
  render();
};
$("#view").onchange = (e) => {
  const t = e.target;
  if (t.id === "ldate") {
    draft.date = t.value && t.value < today() ? t.value : today();
    autosave();
    return render();
  }
  if (["muscle", "mine", "gearf"].includes(t.id)) {
    if (t.id === "mine") {
      mine = db.mine = t.checked;
      save();
    } else if (t.id === "gearf") gearF = t.value;
    else muscle = t.value;
    limit = 20;
    $("#results").innerHTML = results();
  }
  if (t.name === "unit") {
    const old = db.unit;
    db.unit = t.value;
    parked?.ex.forEach((x) => {
      x.rows.forEach((r) => r.weight = weight({ unit: old }, r.weight));
      x.unit = db.unit;
    });
    [...db.routines, ...db.logs].forEach((w) => w.ex.forEach((x) => x.unit ||= t.value));
    save();
  }
  if (t.dataset.eq) {
    db.equipment = db.equipment.filter((n) => n !== t.dataset.eq);
    if (t.checked) db.equipment.push(t.dataset.eq);
    save();
  }
  if (e.target.id === "file" && e.target.files[0]) {
    importXML(e.target.files[0]);
    e.target.value = "";
  }
};
function toXML() {
  const doc = document.implementation.createDocument(null, "reps");
  const add = (p, tag, attrs) => {
    const n = doc.createElement(tag);
    for (const k in attrs) n.setAttribute(k, String(attrs[k]).replace(/[\x00-\x1f]/g, " "));
    p.appendChild(n);
    return n;
  };
  for (const [tag, list] of [["routine", db.routines], ["log", db.logs]]) for (const w of list) {
    const n = add(doc.documentElement, tag, { id: w.id, name: w.name, ...w.date && { date: w.date },
        ...w.note && { note: encodeURIComponent(w.note) }, ...w.days?.length && { days: w.days.join(",") } });
    w.ex.forEach(({ rows, ...x }) => {
      const m = add(n, "exercise", x);
      rows.forEach((t) => add(m, "set", t));
    });
  }
  db.schedules.forEach((s) => add(doc.documentElement, "schedule", { from: s.from, rest: s.rest.join(",") }));
  db.equipment.forEach((name) => add(doc.documentElement, "equipment", { name }));
  if (db.unit) doc.documentElement.setAttribute("unit", db.unit);
  doc.documentElement.setAttribute("rest", restSeconds());
  doc.documentElement.setAttribute("awake", db.awake !== false);
  doc.documentElement.setAttribute("mine", mine);
  doc.documentElement.setAttribute("hidebody", !!db.hideBody);
  doc.documentElement.setAttribute("exported", today());
  if (db.profile) add(doc.documentElement, "profile", db.profile);
  (db.body || []).forEach((b) => add(doc.documentElement, "body", b));
  return new XMLSerializer().serializeToString(doc);
}
async function exportXML() {
  const file = new File([toXML()], `reps-backup-${today()}.xml`, { type: "text/xml" });
  if (matchMedia("(pointer:coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return exported();
    } catch (e) {
      if (e.name === "AbortError") return;
    }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5e3);
  exported();
}
async function importXML(f) {
  const doc = new DOMParser().parseFromString(await f.text(), "text/xml");
  if (doc.querySelector("parsererror") || doc.documentElement.tagName !== "reps") return say("That file is not a Reps backup.");
  const all = (t) => [...doc.getElementsByTagName(t)], g = (n, a) => n.getAttribute(a) || "";
  const work = (n) => ({ id: g(n, "id") || uid(), name: g(n, "name"), ex: [...n.children].map((x) => ({ name: g(x, "name"), muscle: g(x, "muscle"), equipment: g(x, "equipment"), ...x.children.length ? { rows: [...x.children].map((t) => ({ reps: g(t, "reps"), weight: g(t, "weight"), done: g(t, "done") === "true" })) } : { sets: g(x, "sets"), reps: g(x, "reps"), weight: g(x, "weight") }, img: g(x, "img"), ...["kg", "lb"].includes(g(x, "unit")) && { unit: g(x, "unit") } })) });
  const u = g(doc.documentElement, "unit"), next = {
    ...["kg", "lb"].includes(u) && { unit: u },
    equipment: all("equipment").map((n) => g(n, "name")),
    routines: all("routine").map((n) => ({ ...work(n), days: g(n, "days").split(",").filter(Boolean).map(Number) })),
    logs: all("log").map((n) => ({ ...work(n), date: g(n, "date"), note: decodeURIComponent(g(n, "note")) })).filter((l) => /^\d{4}-\d\d-\d\d$/.test(l.date)).sort((a, b) => a.date.localeCompare(b.date)),
    schedules: all("schedule").map((n) => ({ from: g(n, "from"), rest: g(n, "rest").split(",").filter(Boolean).map(Number) }))
  };
  [...next.routines, ...next.logs].forEach((w) => w.id = w.id.replace(/\W/g, ""));
  const rest = g(doc.documentElement, "rest"), awake = g(doc.documentElement, "awake");
  const hasData = db.logs.length || db.routines.length || db.body?.length;
  if (hasData && !confirm("Replace the data in this app with this backup?")) return;
  const attrs = (n) => Object.fromEntries([...n.attributes].map((a) => [a.name, a.name === "date" || a.name === "sex" || a.name === "id" ? a.value.replace(/[^\w-]/g, "") : Number(a.value)]));
  const profile = doc.getElementsByTagName("profile")[0];
  next.body = [...doc.getElementsByTagName("body")].map(attrs);
  if (profile) next.profile = attrs(profile);
  const only = g(doc.documentElement, "mine"), hidden = g(doc.documentElement, "hidebody");
  if (only) next.mine = only === "true";
  if (hidden) next.hideBody = hidden === "true";
  const exportedOn = g(doc.documentElement, "exported");
  next.exportedOn = /^\d{4}-\d\d-\d\d$/.test(exportedOn) ? exportedOn : db.exportedOn;
  db = next;
  parked = null;
  mine = db.mine ?? true;
  if (REST.some(([v]) => String(v) === rest)) db.rest = Number(rest);
  if (awake) db.awake = awake === "true";
  db.since = db.lastExport = today();
  metricDefault();
  canSave = true;
  draft = null;
  save();
  render();
  say("Backup imported");
}
function clock() {
  const n = new Date();
  $("#dow").textContent = n.toLocaleDateString(void 0, { weekday: "long" });
  $("#date").textContent = n.toLocaleDateString(void 0, { month: "long", day: "numeric", year: "numeric" });
  $("#time").textContent = n.toLocaleTimeString(void 0, { hour: "numeric", minute: "2-digit" });
}
clock();
setInterval(clock, 1e3);
document.addEventListener("visibilitychange", clock);
function tick() {
  if (today() !== seen) {
    seen = today();
    render();
  } else head();
}
setInterval(tick, 3e4);
document.addEventListener("visibilitychange", tick);
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js");
document.addEventListener("click", (e) => {
  const i = e.target;
  if (i.matches?.(".thumb,.pics img")) {
    $("#lb img").src = i.src;
    $("#lb").hidden = false;
  } else if (i.closest?.("#lb")) $("#lb").hidden = true;
});
document.addEventListener("gesturestart", (e) => e.preventDefault());
const REST = [[0, "Off"], [30, "30 sec"], [60, "60 sec"], [120, "2 min"], [180, "3 min"], [300, "5 min"]];
const restSeconds = () => db.rest ?? 60;
if (!db.since) {
  db.since = today();
  if (db.logs.length) save();
}
function exported() {
  db.lastExport = db.exportedOn = today();
  save();
  if (view === "backup") render();
}

SUB.splice(SUB.indexOf("backup"), 0, "workout");
views.workout = () => `<div class="card"><h2>Workout</h2>
<label>Rest timer<select id="rest">${REST.map(([v, n]) => `<option value="${v}"${v === restSeconds() ? " selected" : ""}>${n}</option>`).join("")}</select></label>
<label class="chip"><input type="checkbox" id="awake"${db.awake !== false ? " checked" : ""}>Keep screen awake while logging</label></div>`;

const bar = document.createElement("div");
bar.id = "timer";
bar.hidden = true;
bar.innerHTML = '<span>Rest</span><b></b><button type="button">Skip</button>';
document.body.appendChild(bar);
let restEnd = 0, restTick = 0;
function stopRest() {
  clearInterval(restTick);
  bar.hidden = true;
}
function showRest() {
  const left = Math.max(0, Math.ceil((restEnd - Date.now()) / 1e3));
  bar.querySelector("b").textContent = left ? Math.floor(left / 60) + ":" + pad(left % 60) : "Go!";
  if (!left) {
    clearInterval(restTick);
    navigator.vibrate?.(300);
    restTick = setTimeout(stopRest, 4e3);
  }
}
function startRest() {
  if (!restSeconds()) return;
  stopRest();
  restEnd = Date.now() + restSeconds() * 1e3;
  bar.hidden = false;
  showRest();
  restTick = setInterval(showRest, 250);
}
bar.querySelector("button").onclick = stopRest;

let lock = null, locking = false;
async function wake() {
  const want = db.awake !== false && view === "log" && !!draft && document.visibilityState === "visible";
  if (!navigator.wakeLock || locking) return;
  locking = true;
  try {
    if (want && (!lock || lock.released)) lock = await navigator.wakeLock.request("screen");
    if (!want && lock) {
      await lock.release();
      lock = null;
    }
  } catch (e) {
    lock = null;
  }
  locking = false;
}
document.addEventListener("visibilitychange", wake);

$("#view").addEventListener("change", (e) => {
  const t = e.target;
  if (t.dataset.f === "done" && t.checked) startRest();
  if (t.id === "rest") {
    db.rest = Number(t.value);
    save();
    if (!db.rest) stopRest();
  }
  if (t.id === "awake") {
    db.awake = t.checked;
    save();
  }
  if (t.id === "record") {
    record = t.value;
    render();
  }
});

let record = "";
function records() {
  const names = [...new Set(db.logs.flatMap((l) => l.ex.map((x) => x.name)))].sort();
  if (!names.length) return "";
  if (!names.includes(record)) record = names[0];
  let best = 0, bestDate = "", reps = 0;
  const sessions = [];
  db.logs.forEach((l) => {
    let top = 0;
    l.ex.filter((x) => x.name === record).forEach((x) => x.rows.forEach((t) => {
      top = Math.max(top, Number(weight(x, t.weight)) || 0);
      reps = Math.max(reps, Number(t.reps) || 0);
    }));
    if (top > best) {
      best = top;
      bestDate = l.date;
    }
    if (top) sessions.push({ date: l.date, top });
  });
  const shown = sessions.slice(-8);
  return `<div class="card"><h2>Personal records</h2><select id="record" aria-label="Exercise">${names.map((n) => `<option${n === record ? " selected" : ""}>${esc(n)}</option>`).join("")}</select>
<p>Heaviest: <b>${best ? best + " " + db.unit : "–"}</b>${bestDate ? ` <span class="mute">${bestDate}</span>` : ""}<br>Most reps in a set: <b>${reps || "–"}</b></p>
<div class="chart">${shown.map((d) => `<div><small>${d.top}</small><i style="height:${d.top / best * 100}px"></i><small>${Number(d.date.slice(5, 7))}/${Number(d.date.slice(8))}</small></div>`).join("")}</div></div>`;
}
views.stats = () => stats() + records();

function backupNudge() {
  const from = noon(db.lastExport || db.since), days = Math.round((noon(today()) - from) / 864e5);
  if (!db.logs.length || days < 7 || db.snooze === today()) return "";
  return `<div class="card"><h2>Back up your data</h2><p class="mute">It has been a week or more since your last export.</p><button class="main" data-go="backup">Go to Backup</button><button class="link" id="later">Not today</button></div>`;
}
const baseRender = render;
render = function() {
  baseRender();
  if (view !== "log") stopRest();
  wake();
};

function bestStreak() {
  const done = new Set(db.logs.map((l) => l.date));
  if (!done.size) return 0;
  const d = noon([...done].sort()[0]);
  let n = 0, best = 0;
  for (let k = key(d); k <= today(); d.setDate(d.getDate() + 1), k = key(d)) {
    if (done.has(k)) best = Math.max(best, ++n);
    else if (!isRest(k) && k !== today()) n = 0;
  }
  return best;
}

function autosave() {
  if (view === "log" && draft?.id) saveLog();
}
$("#view").addEventListener("change", (e) => {
  if (["name", "reps", "weight"].includes(e.target.dataset.f)) autosave();
});

$("#view").addEventListener("input", (e) => {
  if (e.target.id === "note") draft.note = e.target.value;
});
$("#view").addEventListener("change", (e) => {
  const t = e.target;
  if (t.id === "note") autosave();
  if (t.id === "level") {
    level = t.value;
    limit = 20;
    $("#results").innerHTML = results();
  }
  if (t.id === "bs") $("#hipbox").hidden = t.value !== "female";
});
$("#view").addEventListener("toggle", (e) => {
  if (e.target.id === "filters") filtersOpen = e.target.open;
}, true);

const imperial = () => db.unit === "lb";
const toShow = (v, factor) => v ? Math.round(v / (imperial() ? factor : 1) * 10) / 10 : "";
const bmiOf = (b) => db.profile?.height ? Math.round(b.weight / (db.profile.height / 100) ** 2 * 10) / 10 : 0;
function fatOf(b) {
  const p = db.profile, inch = (cm) => cm / 2.54;
  if (!p) return 0;
  const girth = p.sex === "female" ? b.waist + b.hip - b.neck : b.waist - b.neck;
  if (!b.neck || !b.waist || girth <= 0 || p.sex === "female" && !b.hip) return 0;
  const v = p.sex === "female" ? 163.205 * Math.log10(inch(girth)) - 97.684 * Math.log10(inch(p.height)) - 78.387 : 86.01 * Math.log10(inch(girth)) - 70.041 * Math.log10(inch(p.height)) + 36.76;
  return v > 0 && v < 75 ? Math.round(v * 10) / 10 : 0;
}
const massOf = (b, lean) => fatOf(b) ? b.weight * (lean ? 1 - fatOf(b) / 100 : fatOf(b) / 100) : 0;
const massText = (kg) => kg ? toShow(kg, 0.45359237) + " " + db.unit : "–";
const summary = (b) => `BMI: <b>${bmiOf(b) || "–"}</b><br>Estimated body fat: <b>${fatOf(b) ? fatOf(b) + "%" : "–"}</b><br>Estimated fat mass: <b>${massText(massOf(b))}</b><br>Estimated lean mass: <b>${massText(massOf(b, true))}</b>`;
let graph = "weight";
$("#view").addEventListener("change", (e) => {
  if (e.target.id === "graph") {
    graph = e.target.value;
    render();
  }
});
function lastTime(x) {
  const name = x.name.trim().toLowerCase(), date = draft.date || today();
  const same = (y) => y.name.trim().toLowerCase() === name;
  const log = name && [...db.logs].reverse().find((l) => l.id !== draft.id && l.date <= date && l.ex.some(same));
  if (!log) return "";
  const rows = log.ex.filter(same).flatMap((y) => y.rows.map((t) => ({ ...t, y })));
  const done = rows.filter((t) => t.done);
  const sets = (done.length ? done : rows).map((t) => esc(t.reps) + (t.weight ? " × " + esc(weight(t.y, t.weight)) + " " + db.unit : " reps"));
  return `<small class="mute last">Last time (${noon(log.date).toLocaleDateString(undefined, { month: "short", day: "numeric" })}): ${sets.join(", ")}</small>`;
}
views.measurements = () => {
  const list = db.body || [], p = db.profile || {}, last = list.at(-1) || {}, len = imperial() ? "in" : "cm";
  const field = (id, label, value) => `<label>${label}<input id="${id}" inputmode="decimal" value="${value}"></label>`;
  const chart = (title, f) => {
    const data = list.slice(-8).map((b) => ({ date: b.date, v: f(b) })), max = Math.max(1, ...data.map((d) => d.v));
    return list.length ? `<div class="card"><h2>${title}</h2><div class="chart">${data.map((d) => `<div><small>${d.v || ""}</small><i style="height:${d.v / max * 100}px"></i><small>${Number(d.date.slice(5, 7))}/${Number(d.date.slice(8))}</small></div>`).join("")}</div></div>` : "";
  };
  const now = list.length ? `<p>${summary(last)}</p>` : "";
  return `<div class="card"><h2>New check-in</h2>${now}
<label>Formula<select id="bs"><option value="male">Male</option><option value="female"${p.sex === "female" ? " selected" : ""}>Female</option></select></label>
${field("bh", `Height (${len})`, toShow(p.height, 2.54))}${field("bw", `Weight (${db.unit})`, "")}${field("bn", `Neck (${len}, optional)`, "")}${field("bwa", `Waist (${len}, optional)`, "")}
<div id="hipbox"${p.sex === "female" ? "" : " hidden"}>${field("bhip", `Hips (${len}, optional)`, "")}</div>
<details><summary>How to measure</summary><ul><li>Use a soft tape, snug without squeezing the skin. Stand relaxed.</li><li>Height: without shoes.</li><li>Neck: just below the Adam’s apple, tape sloping slightly down at the front.</li><li>Waist: men at the navel, women at the narrowest point. Breathe out normally.</li><li>Hips (women): feet together, at the widest point.</li></ul></details>
<small>For adults. Body fat is an estimate (US Navy method). BMI can’t tell muscle from fat.</small><button class="main" id="bsave">Save check-in</button></div>
${list.length ? `<select id="graph" aria-label="Graph">${[["weight", "Weight"], ["bmi", "BMI"], ["fat", "Body fat"], ["fatmass", "Fat mass"], ["lean", "Lean mass"]].map(([v, n]) => `<option value="${v}"${v === graph ? " selected" : ""}>${n}</option>`).join("")}</select>` : ""}
${chart(...{
    weight: [`Weight (${db.unit})`, (b) => toShow(b.weight, 0.45359237)],
    bmi: ["BMI", bmiOf],
    fat: ["Body fat (%)", fatOf],
    fatmass: [`Fat mass (${db.unit})`, (b) => toShow(massOf(b), 0.45359237)],
    lean: [`Lean mass (${db.unit})`, (b) => toShow(massOf(b, true), 0.45359237)]
  }[graph])}
${list.length ? "<h2>History</h2>" : ""}
${list.slice().reverse().map((b) => `<div class="card"><div class="row"><h2>${esc(b.date)}</h2><button class="link" data-body="${esc(b.id)}">Delete</button></div>Weight: <b>${massText(b.weight)}</b><br>${summary(b)}</div>`).join("")}`;
};
$("#view").addEventListener("click", (e) => {
  const t = e.target;
  if (t.id === "bsave") {
    const num = (id, factor) => (Number($("#" + id).value.replace(",", ".")) || 0) * (imperial() ? factor : 1);
    const height = num("bh", 2.54), weightKg = num("bw", 0.45359237);
    if (height < 100 || height > 250 || weightKg < 25 || weightKg > 400) return say("Check your height and weight.");
    db.profile = { height, sex: $("#bs").value };
    db.body = (db.body || []).filter((b) => b.date !== today());
    db.body.push({ id: uid(), date: today(), weight: weightKg, neck: num("bn", 2.54), waist: num("bwa", 2.54), hip: num("bhip", 2.54) });
    save();
    render();
    say("Check-in saved");
  }
  if (t.dataset.body && confirm("Delete this check-in?")) {
    db.body = db.body.filter((b) => b.id !== t.dataset.body);
    save();
    render();
  }
});
function bodyNudge() {
  const last = db.body?.at(-1);
  if (!last || db.bodySnooze === today() || Math.round((noon(today()) - noon(last.date)) / 864e5) < 30) return "";
  return `<div class="card"><h2>Time for a check-in</h2><p class="mute">It has been 30 days since your last measurements.</p><button class="main" data-go="measurements">Add measurements</button><button class="link" id="blater">Not today</button></div>`;
}
$("#view").addEventListener("click", (e) => {
  if (e.target.id !== "clearf") return;
  q = muscle = gearF = level = "";
  limit = 20;
  render();
});

function latestRecord() {
  const best = {};
  let last = null;
  db.logs.forEach((l) => l.ex.forEach((x) => {
    const top = Math.max(0, ...x.rows.map((t) => Number(weight(x, t.weight)) || 0));
    if (top > (best[x.name] || 0)) {
      best[x.name] = top;
      last = { name: x.name, top, date: l.date };
    }
  }));
  return last ? `<div class="tile mini"><small>Latest record</small><b>${last.top} ${db.unit}</b><span>${esc(last.name)}</span><small class="mute">${esc(last.date)}</small></div>` : "";
}
function bodyCard() {
  const list = db.body || [], a = list.at(-1), b = list.at(-2);
  if (!a || db.hideBody) return "";
  const change = (now, before) => before ? ` (${now - before > 0 ? "+" : ""}${Math.round((now - before) * 10) / 10})` : "";
  const weightNow = toShow(a.weight, 0.45359237), fat = fatOf(a);
  return `<div class="tile mini"><small>Body</small><b>${weightNow} ${db.unit}</b><small class="mute">${change(weightNow, b && toShow(b.weight, 0.45359237))}</small><span>${fat ? "Fat " + fat + "%" + change(fat, b && fatOf(b)) : ""}</span><button class="link" data-go="measurements">View</button></div>`;
}
function duo() {
  const cards = latestRecord() + bodyCard();
  return cards ? `<div class="tiles">${cards}</div>` : "";
}
views.today = () => (parked ? resumeCard() : upNext()) + duo() + recent() + `<div class="card">${totals()}</div>`;

const measureView = views.measurements;
views.measurements = () => measureView() + `<label class="chip"><input type="checkbox" id="showbody"${db.hideBody ? "" : " checked"}>Show body summary on Home</label>`;
$("#view").addEventListener("change", (e) => {
  if (e.target.id === "showbody") {
    db.hideBody = !e.target.checked;
    save();
  }
});

function resumeCard() {
  return `<div class="card"><h2>Workout in progress</h2><p class="mute">${esc(parked.name || "Blank workout")}</p><button class="main" data-go="log">Resume workout</button></div>`;
}
const pageRender = render;
render = function() {
  pageRender();
  $("#top").innerHTML = view === "today" ? bodyNudge() + backupNudge() : "";
};
$("#top").onclick = (e) => {
  const t = e.target;
  if (t.id === "later" || t.id === "blater") {
    db[t.id === "later" ? "snooze" : "bodySnooze"] = today();
    save();
    return render();
  }
  $("#view").onclick(e);
};
$("#logo").onclick = () => go("today");

go("today");
