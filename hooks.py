"""Small helpers that MkDocs runs while it builds the book.
They replace {{quiz}}, {{simulation}} and similar marks in the pages, using the files in the data folder."""
import html, json, random, re
from pathlib import Path
from urllib.parse import urlparse
import yaml

ROOT = Path(__file__).parent
PARTS = [("Foundations", 1, 4), ("Core building blocks", 5, 9), ("Distributed systems", 10, 14), ("Architecture and infrastructure", 15, 19),
         ("Specialized systems", 20, 24), ("Case studies", 25, 26), ("Low-level design", 27, 28), ("Advanced practice", 29, 30)]
MINUTES = [35, 45, 35, 45, 50, 60, 45, 45, 50, 55, 60, 55, 55, 50, 50, 55, 45, 45, 55, 50, 45, 45, 55, 55, 60, 60, 45, 45, 60, 60]
esc = html.escape
S = {}

def load(name):
    return yaml.safe_load((ROOT / "data" / name).read_text(encoding="utf-8"))

def titles():
    return {n: re.search(r"^# \d+\. (.+)$", (ROOT / f"docs/chapters/ch{n:02d}.md").read_text(encoding="utf-8"), re.M).group(1) for n in range(1, 31)}

def on_pre_build(config):
    S.update(ideas=load("ideas.yml"), quizzes=load("quizzes.yml"), videos=load("videos.yml"), titles=titles())
    ids = {i["id"] for i in S["ideas"]}
    for i in S["ideas"]:
        bad = [x for x in i["needs"] or [] if x not in ids]
        if bad: raise SystemExit(f'data/ideas.yml: "{i["id"]}" needs unknown ideas: {bad}')
    for n, qs in S["quizzes"].items():
        for q in qs:
            if q["idea"] not in ids: raise SystemExit(f'data/quizzes.yml, chapter {n}: unknown idea "{q["idea"]}"')
    data = {i["id"]: [i["name"], i["chapter"], i["needs"] or [], i["meaning"], re.sub(r"\.md", "/", i["link"])] for i in S["ideas"]}
    js = "/* Made automatically from data/ideas.yml. Edit that file, not this one. */\nwindow.IDEAS = " + json.dumps(data, ensure_ascii=False) + ";\nwindow.CHAPTERS = " + json.dumps(S["titles"], ensure_ascii=False) + ";\n"
    out = ROOT / "docs/assets/js/ideas.js"
    if not out.exists() or out.read_text(encoding="utf-8") != js: out.write_text(js, encoding="utf-8")

def video(n):
    v = (S["videos"].get(n) or "").strip()
    return v if urlparse(v).scheme in ("http", "https") else ""

def quiz(n):
    out = ['<div class="quiz">']
    for k, q in enumerate(S["quizzes"][n], 1):
        opts = [(q["right"], True)] + [(w, False) for w in q["wrong"]]
        random.Random(n * 10 + k).shuffle(opts)
        out.append(f'<fieldset data-idea="{q["idea"]}"><legend>{k}. {esc(q["question"])}</legend>')
        out += [f'<label><input type="radio" name="q{n}-{k}"{" data-right" if ok else ""}><span>{esc(t)}</span></label>' for t, ok in opts]
        out.append(f'<div class="why" aria-live="polite" data-why="{esc(q["why"], True)}"></div></fieldset>')
    return "".join(out) + "</div>"

def sim(n):
    return f'<section class="sim" data-sim="{n}"><noscript>This simulation needs JavaScript.</noscript></section>'

def header(n):
    v = video(n)
    watch = f' <a href="{esc(v, True)}">Watch the video lesson ({MINUTES[n-1]} minutes)</a>' if v else ""
    return f'<div class="chapter-top" data-chapter="{n}" data-video="{esc(v, True)}"><p>Part: {next(p for p, a, b in PARTS if a <= n <= b)}.{watch}</p><div class="chapter-map"></div></div>'

def on_page_markdown(md, page, config, files):
    n = page.meta.get("chapter")
    if n:
        md = md.replace("{{chapter_header}}", header(n)).replace("{{quiz}}", quiz(n)).replace("{{simulation}}", sim(n))
    md = re.sub(r"\{\{simulation:(\d+)\}\}", lambda m: sim(m.group(1)), md)
    if "{{glossary}}" in md:
        rows = [f'<div id="{i["id"]}"><dt>{esc(i["name"])}</dt><dd>{esc(i["meaning"])} <a href="../{i["link"].replace(".md", "/")}">Read about it in chapter {i["chapter"]}</a></dd></div>' for i in sorted(S["ideas"], key=lambda i: i["name"].lower())]
        md = md.replace("{{glossary}}", '<dl class="gloss">\n' + "\n".join(rows) + "\n</dl>")
    if "{{contents}}" in md:
        out = []
        for p, a, b in PARTS:
            out += [f"### {p}", "", f'<ol class="chapters" start="{a}">' + "".join(f'<li><a href="chapters/ch{k:02d}/">{esc(S["titles"][k])}</a></li>' for k in range(a, b + 1)) + "</ol>", ""]
        md = md.replace("{{contents}}", "\n".join(out))
    return md
