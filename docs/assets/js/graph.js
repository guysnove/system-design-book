/* The learning graph page. The method and the format are Dan McCreary's: https://github.com/dmccreary/ibook-skills (CC BY-NC-SA 4.0). */
(() => {
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  function start() {
    const root = document.getElementById("graph"); if (!root || root.dataset.on) return; root.dataset.on = 1;
    const map = root.querySelector(".graph-map"), cols = root.querySelector(".cols"), box = root.querySelector(".this-idea"), pick = root.querySelector(".find");
    let list = []; try { list = JSON.parse(localStorage.getItem("sdbook:lessons") || "[]"); } catch { /* no storage */ } const done = Object.fromEntries(list.map(x => [x, 1]));
    const N = new Map([...cols.querySelectorAll("a")].map(a => { const ch = +a.closest("section").dataset.ch, d = a.dataset; return [+d.id, { id: +d.id, a, ch, lesson: +d.lesson, label: a.textContent, key: d.key, group: d.group, cis: +d.cis, needs: d.needs ? d.needs.split(" ").map(Number) : [], next: [], done: !!done[`${ch}-${d.lesson}`], color: a.querySelector("i").style.background }]; }));
    N.forEach(n => { n.needs.forEach(i => N.get(i).next.push(n.id)); if (n.done) { n.a.classList.add("done"); n.a.append(el("span", "tick", " ✓"), el("span", "sr", " finished")); } });
    const reach = (id, way) => { const s = new Set(), go = i => N.get(i)[way].forEach(k => { if (!s.has(k)) { s.add(k); go(k); } }); go(id); return s; };
    const order = ids => [...ids].map(i => N.get(i)).sort((a, b) => a.ch - b.ch || a.lesson - b.lesson || a.id - b.id);
    const lessonName = n => n.lesson ? window.LESSONS[n.ch][n.lesson - 1][1] : "the first page", where = n => n.lesson ? `Chapter ${n.ch}, lesson ${n.lesson}: ${lessonName(n)}` : `Chapter ${n.ch}, ${lessonName(n)}`;

    // ---- the search ----
    const label = el("label", "", "Idea"), input = el("input"), found = el("ul", "found"); input.id = "idea-search"; input.type = "search"; input.placeholder = "For example: cache"; input.autocomplete = "off"; label.htmlFor = input.id; found.hidden = true;
    const search = () => {
      const q = input.value.trim().toLowerCase(); const hits = q.length < 2 ? [] : [...N.values()].filter(n => n.label.toLowerCase().includes(q)).sort((a, b) => b.label.toLowerCase().startsWith(q) - a.label.toLowerCase().startsWith(q) || b.cis - a.cis).slice(0, 8);
      found.replaceChildren(...hits.map(n => { const li = el("li"); li.append(chip(n), el("span", "", ` chapter ${n.ch}`)); return li; })); if (q.length >= 2 && !hits.length) found.append(el("li", "", "No idea with this name. Try another word.")); found.hidden = q.length < 2;
    };
    input.addEventListener("input", search); input.addEventListener("keydown", e => { if (e.key === "Enter") { const b = found.querySelector("button"); if (b) b.click(); } if (e.key === "Escape") found.hidden = true; });
    const tries = el("p", "tries", "Or try: "); ["Cache", "Load balancer", "Sharding", "Message queue", "CAP theorem", "WebSocket", "Retrieval-augmented generation"].forEach(t => { const n = [...N.values()].find(x => x.label === t); if (n) tries.append(chip(n), " "); });
    pick.append(label, input, found, tries);

    function chip(n) { const b = el("button", "chip"), i = el("i"); b.type = "button"; i.style.background = n.color; b.append(i, n.label); if (n.done) b.append(el("span", "tick", " ✓"), el("span", "sr", " finished")); b.onclick = () => choose(n.id, true); return b; }

    // ---- one idea ----
    function choose(id, scroll) {
      const n = N.get(id), before = reach(id, "needs"), after = reach(id, "next"); history.replaceState(null, "", "#" + n.key); found.hidden = true; input.value = n.label;
      const row = el("div", "around"), part = (title, ids, none) => { const d = el("div"); d.append(el("h4", "", title)); if (ids.length) { const u = el("ul"); order(ids).forEach(x => { const l = el("li"); l.append(chip(x)); u.append(l); }); d.append(u); } else d.append(el("p", "", none)); return d; };
      const mid = el("div", "now"), go = el("a", "s-btn", "Read about it"); go.href = n.a.href; mid.append(el("h3", "", n.label), el("p", "", (window.IDEAS[n.key] || [])[3]), el("p", "small", where(n)), go);
      row.append(part("Learn first", n.needs, "Nothing. You can start here."), mid, part("Then you can learn", n.next, "This is the end of a path."));
      const all = order(before), have = all.filter(x => x.done).length, steps = el("details", "steps"), s = el("summary", "", all.length ? `All steps to “${n.label}”: ${all.length} idea${all.length > 1 ? "s" : ""}${have ? `, and you finished ${have}` : ""}` : "This idea needs nothing before it"); steps.append(s);
      if (all.length) { const ol = el("ol"); let k = 0, last = ""; all.forEach(x => { const key = x.ch + "-" + x.lesson; if (key !== last) { const li = el("li", x.done ? "done" : ""), a = el("a", "", lessonName(x)); a.href = x.a.href; li.append(a, el("span", "", ` (chapter ${x.ch})`), el("br")); ol.append(li); last = key; k = 0; } ol.lastChild.append(k++ ? "; " : "", x.label); }); steps.append(ol); }
      box.replaceChildren(row, steps, el("p", "small", after.size ? `${after.size} later idea${after.size > 1 ? "s need" : " needs"} this one, directly or through others.` : ""));
      cols.classList.add("some"); N.forEach(x => { x.a.classList.toggle("before", before.has(x.id)); x.a.classList.toggle("after", after.has(x.id)); x.a.classList.toggle("this", x === n); if (x === n) x.a.setAttribute("aria-current", "true"); else x.a.removeAttribute("aria-current"); });
      draw(n, before); const c = n.a.closest("section"); map.scrollTo({ left: c.offsetLeft - map.clientWidth / 2 + c.offsetWidth / 2, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      if (scroll) box.scrollIntoView({ block: "nearest" });
    }

    // ---- the lines on the map ----
    const NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg"); svg.setAttribute("aria-hidden", "true"); cols.prepend(svg); let now = null;
    function draw(n, before) {
      now = [n, before]; const o = cols.getBoundingClientRect(), at = x => { const r = x.a.getBoundingClientRect(); return { l: r.left - o.left, r: r.right - o.left, y: r.top - o.top + r.height / 2, on: r.width > 0 }; }; svg.replaceChildren(); svg.setAttribute("width", cols.scrollWidth); svg.setAttribute("height", cols.scrollHeight);
      const line = (a, b, c) => { const p = at(a), q = at(b); if (!p.on || !q.on) return; const e = document.createElementNS(NS, "path"), same = a.ch === b.ch, m = Math.max(24, (q.l - p.r) / 2); e.setAttribute("d", same ? `M${p.l} ${p.y}C${p.l - 14} ${p.y} ${q.l - 14} ${q.y} ${q.l} ${q.y}` : `M${p.r} ${p.y}C${p.r + m} ${p.y} ${q.l - m} ${q.y} ${q.l} ${q.y}`); e.setAttribute("class", c); svg.append(e); };
      [n.id, ...before].forEach(i => { const x = N.get(i); x.needs.forEach(k => line(N.get(k), x, x === n ? "in" : "far")); }); n.next.forEach(k => line(n, N.get(k), "out"));
    }
    addEventListener("resize", () => now && draw(...now)); if (document.fonts) document.fonts.ready.then(() => now && draw(...now));
    cols.addEventListener("click", e => { const a = e.target.closest("a[data-id]"); if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); choose(+a.dataset.id, true); });
    root.querySelectorAll(".legend input").forEach(c => c.addEventListener("change", () => { N.forEach(n => { if (n.group === c.value) n.a.closest("li").hidden = !c.checked; }); if (now) draw(...now); }));

    // ---- the address can name an idea or a chapter ----
    const fromAddress = () => { const k = decodeURIComponent(location.hash.slice(1)), i = [...N.values()].find(n => n.key === k); if (i) { choose(i.id); return true; } const m = k.match(/^(ch)-(\d+)$/); if (!m) return false; const s = document.getElementById("ch-" + m[2]); if (!s) return false; cols.querySelectorAll("section").forEach(x => x.classList.toggle("here", x === s)); map.scrollTo({ left: s.offsetLeft - 24 }); map.scrollIntoView({ block: "start" }); return true; };
    addEventListener("hashchange", fromAddress); fromAddress();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
