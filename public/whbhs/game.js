(() => {
  "use strict";

  const TIERS = [
    { key: "common", name: "HALLWAY TALK", pts: 10 },
    { key: "uncommon", name: "HONOR ROLL", pts: 25 },
    { key: "rare", name: "DEAN'S LIST", pts: 50 },
    { key: "legendary", name: "VALEDICTORIAN", pts: 100 },
  ];
  const MISS = { key: "miss", name: "DETENTION", pts: 0 };

  // Only questions that have answers are played.
  const QUESTIONS = (window.HH_QUESTIONS || []).filter((q) => TIERS.some((t) => (q[t.key] || []).length));

  const $ = (id) => document.getElementById(id);
  const screens = { start: $("screen-start"), q: $("screen-q"), end: $("screen-end") };

  // ---------- matching ----------
  const norm = (s) =>
    String(s)
      .toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/&/g, " and ")
      .replace(/[^a-z0-9 ]+/g, " ")
      .replace(/\b(mr|mrs|ms|miss|dr|mister|the|a|an|ap)\b/g, " ")
      .replace(/\s+/g, " ")
      .trim();

  function lev(a, b) {
    if (a === b) return 0;
    const m = a.length, n = b.length;
    let prev = Array.from({ length: n + 1 }, (_, j) => j);
    for (let i = 1; i <= m; i++) {
      const cur = [i];
      for (let j = 1; j <= n; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      prev = cur;
    }
    return prev[n];
  }
  const allowed = (len) => (len < 5 ? 0 : len < 9 ? 1 : 2);

  // Every answer becomes { label, forms[], tier }.
  function entries(q) {
    const out = [];
    for (const t of TIERS) {
      for (const raw of q[t.key] || []) {
        const parts = raw.split("|").map((s) => s.trim()).filter(Boolean);
        const forms = [...new Set(parts.map(norm).filter(Boolean))];
        out.push({ label: parts[0], forms, tier: t });
      }
    }
    return out;
  }

  function judge(q, input) {
    const n = norm(input);
    if (!n) return null;
    const list = entries(q);
    for (const e of list) if (e.forms.includes(n)) return e;
    let best = null, bestD = Infinity;
    for (const e of list) {
      for (const f of e.forms) {
        const d = lev(n, f);
        if (d <= allowed(f.length) && d < bestD) { best = e; bestD = d; }
      }
    }
    return best;
  }

  // ---------- state ----------
  let i = 0, total = 0, results = [];

  function show(name) {
    for (const [k, el] of Object.entries(screens)) el.hidden = k !== name;
    window.scrollTo(0, 0);
  }
  function setScore(v) { $("score").textContent = v; }
  function tierClass(el, key) {
    el.classList.remove("t-common", "t-uncommon", "t-rare", "t-legendary", "t-miss");
    el.classList.add("t-" + key);
  }

  function renderProgress() {
    const p = $("progress");
    p.textContent = "";
    QUESTIONS.forEach((_, k) => {
      const s = document.createElement("span");
      if (k < results.length) { s.className = "done"; tierClass(s, results[k].tier.key); s.classList.add("done"); }
      else if (k === i) s.className = "now";
      p.appendChild(s);
    });
  }

  function ask() {
    const q = QUESTIONS[i];
    $("q-num").textContent = `QUESTION ${i + 1} OF ${QUESTIONS.length}`;
    $("q-text").textContent = q.prompt;
    $("q-input").value = "";
    $("q-input").disabled = false;
    $("q-form").hidden = false;
    $("btn-skip").hidden = false;
    $("verdict").hidden = true;
    renderProgress();
    show("q");
    $("q-input").focus();
  }

  function answer(text) {
    const q = QUESTIONS[i];
    const hit = text == null ? null : judge(q, text);
    const tier = hit ? hit.tier : MISS;
    total += tier.pts;
    results.push({ prompt: q.prompt, typed: text, hit, tier });
    setScore(total);

    $("q-form").hidden = true;
    $("btn-skip").hidden = true;
    const v = $("verdict");
    tierClass(v, tier.key);
    $("v-badge").textContent = tier.name;
    $("v-answer").textContent = hit
      ? (norm(text) === norm(hit.label) ? hit.label : `${text.trim()} → ${hit.label}`)
      : text ? `"${text.trim()}" isn't on the list.` : "Skipped.";
    $("v-points").textContent = hit
      ? `+${tier.pts} points` + (tier.key === "legendary" ? ". Almost nobody thought of that." : "")
      : "+0 points";
    renderList(q, hit);
    $("btn-next").textContent = i + 1 < QUESTIONS.length ? "NEXT" : "SEE MY SCORE";
    v.hidden = false;
    renderProgress();
    $("btn-next").focus();
  }

  function renderList(q, hit) {
    const box = $("v-list");
    box.textContent = "";
    for (const t of [...TIERS].reverse()) {
      const items = q[t.key] || [];
      if (!items.length) continue;
      const wrap = document.createElement("div");
      tierClass(wrap, t.key);
      const h = document.createElement("h3");
      h.textContent = `${t.name} · ${t.pts}`;
      const chips = document.createElement("div");
      chips.className = "chips";
      for (const raw of items) {
        const s = document.createElement("span");
        s.textContent = raw.split("|")[0].trim();
        if (hit && hit.label === s.textContent && hit.tier.key === t.key) s.className = "you";
        chips.appendChild(s);
      }
      wrap.append(h, chips);
      box.appendChild(wrap);
    }
  }

  function rankFor(score, max) {
    const r = max ? score / max : 0;
    if (r >= 0.75) return "Valedictorian brain. Nobody thinks like you.";
    if (r >= 0.45) return "Dean's List. You see what others miss.";
    if (r >= 0.2) return "Honor Roll. Solid, with a few surprises.";
    if (score > 0) return "Hallway Talk. You said what everyone said.";
    return "Detention. Try again!";
  }

  function finish() {
    $("end-score").textContent = total;
    $("end-rank").textContent = rankFor(total, QUESTIONS.length * 100);
    const ol = $("recap");
    ol.textContent = "";
    for (const r of results) {
      const li = document.createElement("li");
      tierClass(li, r.tier.key);
      const q = document.createElement("span");
      q.className = "q";
      q.textContent = r.prompt;
      const a = document.createElement("span");
      a.className = "a";
      const what = document.createElement("span");
      what.textContent = r.hit ? r.hit.label : r.typed ? r.typed.trim() : "(skipped)";
      const b = document.createElement("b");
      b.textContent = `${r.tier.name} +${r.tier.pts}`;
      a.append(what, b);
      li.append(q, a);
      ol.appendChild(li);
    }
    $("share-note").hidden = true;
    show("end");
  }

  const EMOJI = { common: "⬜", uncommon: "🟩", rare: "🟦", legendary: "🟨", miss: "🟥" };
  async function share() {
    const text = `🌀 Hurricane Hunch · WHBHS\n${results.map((r) => EMOJI[r.tier.key]).join("")} ${total} pts\n${location.href}`;
    const note = $("share-note");
    try {
      await navigator.clipboard.writeText(text);
      note.textContent = "Copied! Paste it anywhere.";
    } catch {
      note.textContent = text;
    }
    note.hidden = false;
  }

  function start() {
    i = 0; total = 0; results = [];
    setScore(0);
    ask();
  }

  // ---------- wire up ----------
  if (!QUESTIONS.length) {
    $("btn-start").disabled = true;
    $("start-note").textContent = "No questions have answers yet. Add them in answers.js.";
    $("start-note").hidden = false;
  }
  $("btn-start").addEventListener("click", start);
  $("btn-again").addEventListener("click", start);
  $("btn-share").addEventListener("click", share);
  $("q-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const val = $("q-input").value;
    if (!norm(val)) { $("q-input").focus(); return; }
    answer(val);
  });
  $("btn-skip").addEventListener("click", () => answer(null));
  $("btn-next").addEventListener("click", () => {
    i += 1;
    if (i < QUESTIONS.length) ask(); else finish();
  });
})();
