/* The system map: one messaging app that grows from 3 boxes to 19.
   ch = the chapter that adds the part. w = place on wide screens, n = place on phones. */
(function () {
  const P = {
    ada: { t: "client", name: "Ada’s phone", early: "Alice’s phone", until: 5, ch: 1, w: [90, 90], n: [90, 40], what: "Writes messages and shows their status.", why: "People need something to type into.", cost: "Phones lose signal, run old versions, and cannot be trusted." },
    bruno: { t: "client", name: "Bruno’s phone", early: "Bob’s phone", until: 5, ch: 1, w: [90, 330], n: [270, 40], what: "Receives messages, and shows each one once.", why: "The other side of the conversation.", cost: "It may be offline when a message arrives." },
    svc: { t: "server", name: "Chat service", early: "Server", until: 12, ch: 1, w: [700, 210], n: [180, 300], what: "Checks each message, stores it, and arranges delivery.", why: "Someone must enforce the rules in one trusted place.", cost: "If every copy stops, nobody can send." },
    db: { t: "database", name: "Database", ch: 1, w: [910, 90], n: [64, 390], what: "Keeps users, chats and messages safely on disk.", why: "A server forgets everything when it restarts.", cost: "Every message waits for a write." },
    cache: { t: "cache", name: "Cache", ch: 7, w: [910, 170], n: [180, 390], what: "Keeps quick copies of popular data.", why: "The same names and photos are read again and again.", cost: "A copy can be out of date." },
    lb: { t: "lb", name: "Load balancer", ch: 8, w: [290, 210], n: [180, 130], what: "Shares incoming traffic among the servers.", why: "One server cannot handle everyone.", cost: "One more part, and it needs a spare too." },
    queue: { t: "queue", name: "Event queue", ch: 9, w: [910, 250], n: [296, 390], what: "Holds work and news until other services are ready.", why: "Slow jobs should not make the sender wait.", cost: "Repeats and delays must be handled." },
    replica: { t: "database", name: "DB replicas", ch: 10, w: [1120, 90], n: [64, 480], what: "Up-to-date copies of the database, ready to take over.", why: "One machine will fail one day.", cost: "Copies can lag a little behind." },
    notif: { t: "server", name: "Notifications", ch: 12, w: [700, 330], n: [296, 300], what: "Wakes up phones when the app is closed.", why: "A separate job that can change on its own.", cost: "Another service to run and watch." },
    backup: { t: "ext", name: "Backups", ch: 13, w: [1120, 170], n: [64, 570], what: "Saved copies from earlier moments.", why: "A mistaken delete is copied to every replica.", cost: "Restoring must be practiced." },
    obj: { t: "database", name: "File storage", ch: 16, w: [490, 440], n: [180, 660], what: "Stores photos and videos. Phones upload straight to it.", why: "Big files would clog the servers and the database.", cost: "Old files must be cleaned up." },
    mon: { t: "ext", name: "Monitoring", ch: 18, w: [1120, 440], n: [296, 570], what: "Collects metrics, logs and traces, and alerts people.", why: "You cannot fix what you cannot see.", cost: "Data costs money, and must never contain message text." },
    auth: { t: "server", name: "Login & rights", ch: 19, w: [490, 210], n: [64, 300], what: "Checks who you are and what you may do.", why: "Every request must be checked.", cost: "If it stops, new logins fail." },
    gw1: { t: "server", name: "Gateway 1", ch: 20, w: [490, 90], n: [90, 215], what: "Holds open connections to many phones.", why: "New messages must arrive at once.", cost: "If it crashes, its phones must reconnect." },
    gw2: { t: "server", name: "Gateway 2", ch: 20, w: [490, 330], n: [270, 215], what: "Holds open connections to many phones.", why: "New messages must arrive at once.", cost: "If it crashes, its phones must reconnect." },
    reg: { t: "cache", name: "Who is where", ch: 20, w: [700, 90], n: [180, 480], what: "Remembers which gateway each phone is connected to.", why: "Ada is on gateway 1 and Bruno is on gateway 2.", cost: "It changes with every connect and disconnect." },
    cdn: { t: "ext", name: "CDN", ch: 21, w: [290, 440], n: [64, 660], what: "Keeps copies of files close to people.", why: "Distance makes downloads slow.", cost: "Copies cost money and must expire." },
    search: { t: "database", name: "Search index", ch: 22, w: [910, 330], n: [296, 480], what: "Finds messages by the words inside them.", why: "A normal database is slow at searching text.", cost: "It is a second copy to keep in step." },
    data: { t: "database", name: "Analytics", ch: 23, w: [1120, 250], n: [180, 570], what: "Answers big questions, such as messages per day.", why: "Huge reports would slow down the live database.", cost: "Numbers arrive later, and privacy needs care." },
    ai: { t: "server", name: "AI features", ch: 24, w: [1120, 330], n: [296, 660], what: "Blocks spam and answers questions.", why: "Some patterns are too complex for simple rules.", cost: "It can be wrong, so it needs limits and checks." }
  };
  const E = [["ada", "svc", 1, 7], ["bruno", "svc", 1, 7], ["ada", "lb", 8], ["bruno", "lb", 8], ["lb", "svc", 8, 18], ["lb", "auth", 19], ["auth", "svc", 19], ["lb", "gw1", 20], ["lb", "gw2", 20], ["gw1", "svc", 20], ["gw2", "svc", 20],
    ["svc", "reg", 20], ["svc", "db", 1], ["svc", "cache", 7], ["svc", "queue", 9], ["db", "replica", 10], ["db", "backup", 13, 0, 1], ["queue", "notif", 12], ["queue", "search", 22], ["queue", "data", 23], ["data", "ai", 24], ["obj", "cdn", 21, 0, 1], ["cdn", "bruno", 21, 0, 1]];
  const NS = "http://www.w3.org/2000/svg", s = (t, a, k) => { const e = document.createElementNS(NS, t); for (const x in a) e.setAttribute(x, a[x]); if (k != null) e.append(k); return e; };
  /* Some boxes have an earlier name. The lessons call the two friends Alice and Bob in chapters 1 to 4, then Ada and Bruno. */
  const nameOf = (k, c) => P[k].early && c < P[k].until ? P[k].early : P[k].name;
  const HINT = "Select any box to see what it does, why it is there and what it costs.", RENAMED = " The two friends were called Alice and Bob in chapters 1 to 4. From now on they are Ada and Bruno.";
  window.SYSTEM_HINT = c => HINT + (c === 5 || c === 6 ? RENAMED : "");
  window.SYSTEM = P;
  window.SYSTEM_NEWS = c => Object.keys(P).filter(k => P[k].ch === c).map(k => P[k].name);
  window.systemMap = function (box, chapter, opt) {
    opt = opt || {}; const mq = matchMedia("(max-width:700px)"), api = { chapter, nodes: {}, edges: [], state: {} };
    const wrap = document.createElement("div"), info = document.createElement("div"); info.className = "map-info"; info.setAttribute("aria-live", "polite"); box.classList.add("sysmap"); box.append(wrap, info);
    api.draw = () => {
      const small = mq.matches, W = small ? 108 : 160, H = small ? 46 : 54, c = api.chapter, at = k => small ? P[k].n : P[k].w, keys = Object.keys(P).filter(k => P[k].ch <= c);
      const A = opt.fixed ? Object.keys(P) : keys, X = A.map(k => at(k)[0]), Y = A.map(k => at(k)[1]), pad = 9, x0 = Math.min(...X) - W / 2 - pad, y0 = Math.min(...Y) - H / 2 - pad;
      const svg = s("svg", { viewBox: `${x0} ${y0} ${Math.max(...X) + W / 2 + pad - x0} ${Math.max(...Y) + H / 2 + pad - y0}`, role: "group", "aria-label": "Map of the messaging system after chapter " + c });
      api.edges = []; api.nodes = {}; api.svg = svg; api.at = at;
      E.forEach(([a, b, f, to, dash]) => { if (c < f || (to && c > to)) return; const p = at(a), q = at(b), l = s("line", { x1: p[0], y1: p[1], x2: q[0], y2: q[1], class: "edge" + (dash ? " dash" : "") }); l.k = a + "-" + b; svg.append(l); api.edges.push(l); });
      keys.forEach(k => {
        const [x, y] = at(k), p = P[k], nm = nameOf(k, c);
        const g = s("g", { class: `node t-${p.t}` + (p.ch === c && c > 1 ? " new" : ""), tabindex: 0, role: "button", "aria-label": nm + ". Show what it does." });
        g.append(s("rect", { class: "hl", x: x - W / 2 - 6, y: y - H / 2 - 6, width: W + 12, height: H + 12 }), s("rect", { class: "b", x: x - W / 2, y: y - H / 2, width: W, height: H }), s("rect", { class: "side", x: x - W / 2, y: y - H / 2, width: 8, height: H }));
        const i = nm.lastIndexOf(" "), two = small && nm.length > 11 && i > 0 ? [nm.slice(0, i), nm.slice(i + 1)] : [nm];
        two.forEach((w, j) => g.append(s("text", { x: x + 4, y: y + (two.length > 1 ? (j ? 15 : -4) : 6), "font-size": small ? 15 : 17 }, w)));
        const go = () => api.show(k); g.addEventListener("click", go); g.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } });
        svg.append(g); api.nodes[k] = g;
      });
      wrap.replaceChildren(svg); api.paint();
    };
    api.show = k => { const p = P[k]; for (const x in api.nodes) api.nodes[x].classList.toggle("sel", x === k); info.innerHTML = `<strong>${nameOf(k, api.chapter)}</strong> (added in chapter ${p.ch})<br>${p.what}<br><b>Why it is here:</b> ${p.why}<br><b>What it costs:</b> ${p.cost}`; if (api.onshow) api.onshow(k); };
    api.hint = t => { info.innerHTML = t; };
    api.paint = st => { if (st) api.state = st; const q = api.state; for (const k in api.nodes) { const c = api.nodes[k].classList; c.toggle("on", !!q.on && q.on.includes(k)); c.toggle("broken", q.broken === k); } };
    api.send = path => {
      if (matchMedia("(prefers-reduced-motion:reduce)").matches) return; const svg = api.svg, d = s("circle", { r: 10, class: "dot" }), pts = path.filter(k => api.nodes[k]).map(k => api.at(k)), T = 430, t0 = performance.now(); svg.append(d);
      (function f(n) { const u = Math.max(0, n - t0) / T, i = Math.floor(u); if (i >= pts.length - 1 || svg !== api.svg) return d.remove(); const r = u - i; d.setAttribute("cx", pts[i][0] + (pts[i + 1][0] - pts[i][0]) * r); d.setAttribute("cy", pts[i][1] + (pts[i + 1][1] - pts[i][1]) * r); requestAnimationFrame(f); })(t0);
    };
    api.route = () => { const c = api.chapter; return c < 8 ? ["ada", "svc", "db", "svc", "bruno"] : c < 19 ? ["ada", "lb", "svc", "db", "svc", "lb", "bruno"] : c < 20 ? ["ada", "lb", "auth", "svc", "db", "svc", "auth", "lb", "bruno"] : ["ada", "lb", "gw1", "svc", "db", "svc", "reg", "svc", "gw2", "lb", "bruno"]; };
    mq.addEventListener("change", api.draw); api.draw(); api.hint(SYSTEM_HINT(chapter)); return api;
  };
})();
