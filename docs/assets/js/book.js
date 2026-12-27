/* Page behaviour: chapter map, simulations, quizzes, word pop-ups, learning graph links and review. */
(function () {
  const D = document, $ = (q, r) => (r || D).querySelector(q), $$ = (q, r) => [...(r || D).querySelectorAll(q)];
  const store = { get(k, d) { try { return JSON.parse(localStorage.getItem("sdbook:" + k)) ?? d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem("sdbook:" + k, JSON.stringify(v)); } catch (e) { } } };
  const base = new URL("../..", D.currentScript.src.split("?")[0].replace(/[^/]*$/, "")).href;   /* the book's home address */
  const el = (t, c, h) => { const e = D.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
  const I = window.IDEAS || {}, state = () => store.get("ideas", {}), url = id => base + I[id][4], ch = n => `chapter ${n}`;
  const leads = {}; for (const k in I) I[k][2].forEach(n => (leads[n] = leads[n] || []).push(k));

  function sims() {
    $$(".sim[data-sim]").forEach((box, i) => { const s = SIMS[box.dataset.sim]; if (!s || box.dataset.on) return; box.dataset.on = 1; if (!i) box.id = "try-it"; const body = el("div"); box.replaceChildren(el("h3", "", "Try it: " + s.title), el("p", "", s.intro), body, el("p", "s-tip", "<strong>What to notice:</strong> " + s.tip)); s.run(body); });
  }
  /* Finished pages. A lesson is saved as "6-3". Before the book had lessons, whole chapters were saved. */
  const pages = n => [...LESSONS[n].map((_, k) => `${n}-${k + 1}`), `${n}-quiz`], whole = n => pages(n).every(p => finished().includes(p));
  function finished() { let f = store.get("lessons"); if (!f) { f = store.get("done", []).flatMap(n => LESSONS[n] ? pages(n) : []); store.set("lessons", f); } return f; }
  function oldAddress() { const top = $(".chapter-top"), m = location.hash.match(/^#s(\d+)$/), n = top && +top.dataset.chapter, k = m && n && SECTIONS[n][m[1]]; if (k) { location.replace(`${LESSONS[n][k - 1][0]}/${location.hash}`); return true; } if (top && /^#try-it/.test(location.hash)) { const s = SIMPAGES[location.hash === "#try-it-2" ? 31 : n]; if (s) { location.replace(base + s); return true; } } }
  function lesson() {
    const w = $(".where[data-lesson]"); if (!w) return; const n = +w.dataset.chapter, k = w.dataset.lesson; store.set("last", n); store.set("page", location.pathname.replace(new URL(base).pathname, ""));
    const v = w.dataset.video; if (v) times(v);
    const f = el("div", "finish"), l = el("label", "s-opt"), c = el("input"); c.type = "checkbox"; c.checked = finished().includes(`${n}-${k}`); c.onchange = () => { const s = new Set(finished()); c.checked ? s.add(`${n}-${k}`) : s.delete(`${n}-${k}`); store.set("lessons", [...s]); }; l.append(c, k === "quiz" ? "I finished this chapter’s quiz" : "I finished this lesson"); f.append(l); $(".md-content__inner").append(f);
  }
  const times = v => $$("h3[data-t]").forEach(h => { const u = new URL(v), t = +h.dataset.t; u.searchParams.set("t", t + "s"); const a = el("a", "watch", `Watch at ${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`); a.href = u.href; h.append(" ", a); });
  function chapter() {
    const top = $(".chapter-top"); if (!top) return; const n = +top.dataset.chapter, news = SYSTEM_NEWS(n), box = $(".chapter-map", top); store.set("last", n);
    const m = el("div"), txt = n === 1 ? "The app you will build starts with these parts." : news.length ? `New in the app: <mark>${news.join("</mark> and <mark>")}</mark>` : "";
    if (txt) { box.append(el("p", "", txt), m); systemMap(m, n); } else { const d = el("details", "", "<summary>See the messaging app so far</summary>"); d.append(m); box.append(d); let on; d.addEventListener("toggle", () => { if (!on) { on = 1; systemMap(m, n); } }); }
    if (top.dataset.video) times(top.dataset.video);
    $$(".lessons li").forEach((li, i) => { const all = pages(n); if (finished().includes(all[i])) li.append(el("span", "done-mark", " ✓ finished")); });
  }
  /* A diagram opens in full size. The reader can drag it, or see the whole picture at once. */
  function zoom() {
    if (!$("figure img")) return;
    const d = el("dialog", "zoom"), x = el("button", "s-btn", "Close"), t = el("button", "s-btn alt"), h = el("p", "", "Drag the picture to see the rest."), bar = el("div", "zoom-bar"), w = el("div", "zoom-view"); let whole = false;
    x.type = t.type = "button"; w.tabIndex = 0; w.setAttribute("role", "group"); w.setAttribute("aria-label", "Diagram"); d.setAttribute("aria-label", "Diagram in full size"); bar.append(x, t, h); d.append(bar, w); D.body.append(d);
    const fit = () => { if (!d.open) return; w.classList.remove("whole"); const over = w.scrollWidth > w.clientWidth + 1 || w.scrollHeight > w.clientHeight + 1; w.classList.toggle("whole", whole && over); t.hidden = !over; h.hidden = !over || whole; w.classList.toggle("drag", over && !whole); t.textContent = whole ? "Full size" : "Whole picture"; };
    x.onclick = () => d.close(); t.onclick = () => { whole = !whole; fit(); }; d.addEventListener("click", e => { if (e.target === d) d.close(); }); d.addEventListener("close", () => D.documentElement.classList.remove("zoomed")); addEventListener("resize", fit);
    $$("figure img").forEach(i => { const b = el("button", "zoom-in"), s = el("span", "", "Enlarge"); b.type = "button"; b.setAttribute("aria-label", "Enlarge: " + i.alt); i.replaceWith(b); b.append(i, s); b.onclick = () => { const c = i.cloneNode(); c.loading = "eager"; w.replaceChildren(c); whole = false; D.documentElement.classList.add("zoomed"); d.showModal(); w.scrollTo(0, 0); fit();
      if (!t.hidden) { whole = true; fit(); if (c.clientWidth < .75 * c.getAttribute("width")) { whole = false; fit(); } }   /* small screens start in full size, so the words are easy to read */ }; });
    let from = null; w.addEventListener("pointerdown", e => { if (e.pointerType === "mouse" && e.button === 0 && !whole) { from = [e.clientX + w.scrollLeft, e.clientY + w.scrollTop]; w.setPointerCapture(e.pointerId); e.preventDefault(); w.focus(); } });
    w.addEventListener("pointermove", e => { if (from) w.scrollTo(from[0] - e.clientX, from[1] - e.clientY); }); ["pointerup", "pointercancel"].forEach(k => w.addEventListener(k, () => { from = null; }));
  }
  function quiz() {
    $$(".quiz fieldset").forEach(f => { const why = $(".why", f), id = f.dataset.idea, i = I[id]; $$("input", f).forEach(x => x.addEventListener("change", () => {
      const ok = x.hasAttribute("data-right"), st = state(); if (!ok) st[id] = "miss"; else if (!f.dataset.tried || st[id] !== "miss") st[id] = "ok"; f.dataset.tried = 1; store.set("ideas", st); why.textContent = "";
      const s = el("strong", ok ? "right" : "wrong", ok ? "Correct. " : "Not this one. "); why.append(s);
      if (ok) why.append(f.dataset.why || why.dataset.why); else if (i) { const a = el("a", "", i[0]); a.href = url(id); why.append("Read about ", a, " again, then try another answer."); const need = i[2].filter(k => st[k] !== "ok" && I[k][1] < i[1])[0]; if (need) { const b = el("a", "", I[need][0]); b.href = url(need); why.append(" It builds on ", b, ` from ${ch(I[need][1])}.`); } }
    })); });
  }
  let pop, from; const shut = () => { if (pop) { pop.remove(); pop = 0; from.setAttribute("aria-expanded", "false"); } };
  function terms() {
    $$("a.term").forEach(a => { a.setAttribute("aria-expanded", "false"); a.addEventListener("click", e => { const id = a.hash.slice(1), i = I[id]; if (!i || e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); const same = pop && from === a; shut(); if (same) return; from = a; pop = el("div", "pop"); pop.setAttribute("role", "status"); pop.append(el("strong", "", i[0]), i[3] + " "); const m = el("a", "", `See ${ch(i[1])}`); m.href = url(id); pop.append(m); D.body.append(pop); a.setAttribute("aria-expanded", "true"); const b = a.getBoundingClientRect(); pop.style.top = b.bottom + scrollY + 6 + "px"; pop.style.left = Math.max(12, Math.min(b.left, D.documentElement.clientWidth - pop.offsetWidth - 12)) + "px"; }); });
    D.addEventListener("click", e => { if (!e.target.closest(".term,.pop")) shut(); }); D.addEventListener("keydown", e => { if (e.key === "Escape") shut(); }); addEventListener("resize", shut);
  }
  function home() {
    const box = $("#grow-map"); if (!box) return; const m = systemMap(box, 1, { fixed: true }), r = $("#grow"), o = $("#grow-text");
    const f = () => { m.chapter = +r.value; m.draw(); const n = SYSTEM_NEWS(m.chapter), t = CHAPTERS[m.chapter]; o.textContent = `Chapter ${r.value}: ${t}. ` + (r.value === "1" ? "Two phones, one server and one database." : n.length ? "New: " + n.join(", ") + "." : "No new boxes. You make the existing ones better."); r.setAttribute("aria-valuetext", o.textContent); m.hint(SYSTEM_HINT(m.chapter)); }; r.addEventListener("input", f); f(); $("#send").onclick = () => m.send(m.route());
    const last = store.get("last"), a = $("#start"), page = store.get("page"); if (page) { a.href = page; a.textContent = `Continue in chapter ${last}`; } else if (last > 1) { a.href = `chapters/ch${String(last).padStart(2, "0")}/`; a.textContent = `Continue with chapter ${last}`; }
    $$('a[href*="chapters/ch"]', $(".md-content__inner")).forEach(x => { if (x !== a && whole(+x.href.match(/ch(\d+)/)[1])) x.after(el("span", "done-mark", " ✓ finished")); });
    const h = $("#contents"), w = el("div", "home-contents"); let g, e = h.nextElementSibling; h.after(w); while (e && !e.classList.contains("small")) { const nx = e.nextElementSibling; if (e.tagName === "H3") { g = el("div"); w.append(g); } (g || w).append(e); e = nx; }
  }
  const chip = (id, go) => { const s = state()[id], b = el("button", "idea" + (s ? " " + s : "")); b.type = "button"; b.textContent = I[id][0]; b.title = s === "ok" ? "You answered this correctly" : s === "miss" ? "You missed this one" : ""; b.dataset.id = id; b.onclick = () => go(id); return b; };
  /* The address of the old idea map leads to the learning graph. */
  function ideas() { if ($("#idea-view")) location.replace(base + "learning-graph/" + location.hash); }
  function review() {
    const box = $("#review-view"); if (!box) return; const st = state(), miss = Object.keys(st).filter(k => st[k] === "miss" && I[k]), ok = Object.keys(st).filter(k => st[k] === "ok").length; box.replaceChildren();
    if (!miss.length) { box.append(el("p", "", ok ? `Nothing to review. You know ${ok} idea${ok > 1 ? "s" : ""} so far.` : "You have not answered any questions yet. Most lessons end with one, and each chapter ends with three.")); const a = el("a", "s-btn", "Go to the book"); a.href = base; box.append(a); return; }
    box.append(el("p", "", `You know ${ok} idea${ok === 1 ? "" : "s"}. ${miss.length === 1 ? "One needs" : miss.length + " need"} another look. Start at the top, because later ideas build on earlier ones.`));
    miss.sort((a, b) => I[a][1] - I[b][1]).forEach(k => { const i = I[k], d = el("div", "rev"), r = el("a", "s-btn", `Read it in ${ch(i[1])}`), b = el("button", "s-btn alt", "I know it now"); d.append(el("h3", "", i[0]), el("p", "", i[3])); const need = i[2].filter(x => st[x] !== "ok"); if (need.length) { const p = el("p", "", "Make sure you know these first: "); need.forEach(x => p.append(chip(x, y => { location.href = base + "learning-graph/#" + y; }))); d.append(p); } r.href = url(k); b.type = "button"; b.onclick = () => { const s = state(); s[k] = "ok"; store.set("ideas", s); review(); }; const w = el("div", "s-row"); w.append(r, b); d.append(w); box.append(d); });
  }
  function lists() {
    const l = $("#sim-list"); if (l) { l.replaceChildren(); Object.keys(SIMS).sort((a, b) => (a == 31 ? 29.5 : a) - (b == 31 ? 29.5 : b)).forEach(n => { const c = n == 31 ? 29 : n, d = el("div", "sim-card"), a = el("a", "", SIMS[n].title); a.href = base + SIMPAGES[n]; d.append(a, el("br"), `Chapter ${c}. ${SIMS[n].intro}`); l.append(d); }); }
    const g = $("#gsearch"); if (g) g.addEventListener("input", () => { const q = g.value.trim().toLowerCase(); let n = 0; $$(".gloss>div").forEach(d => { const hit = d.textContent.toLowerCase().includes(q); d.hidden = !hit; n += hit; }); $("#gnone").hidden = n > 0; });
  }
  function start() { if (oldAddress()) return; chapter(); lesson(); sims(); quiz(); zoom(); terms(); home(); ideas(); review(); lists(); if (/^#try-it/.test(location.hash)) { const t = D.getElementById(location.hash.slice(1)); t && t.scrollIntoView(); } }
  D.readyState === "loading" ? D.addEventListener("DOMContentLoaded", start) : start();
})();
