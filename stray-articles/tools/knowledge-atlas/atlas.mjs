import { neighborhood, graphController } from "./graph.mjs";
const $ = (id) => document.getElementById(id);
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
const key = (s) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s·–—-]/g, "");
const index = (rows) => new Map(rows.map((item) => [item.id, item]));
const option = (id, label) => `<option value="${esc(id)}">${esc(label)}</option>`;
async function load(name) {
  const response = await fetch("./data/" + name + ".json");
  if (!response.ok) throw Error(name + " " + response.status);
  return response.json();
}
Promise.all(["fields", "nodes", "sources", "edges"].map(load))
  .then(start)
  .catch((error) => {
    $("message").textContent = "无法读取知识库。请通过本地 HTTP 服务打开，并检查 data 目录。";
    console.error(error);
  });
function start([fields, nodes, sources, edges]) {
  const N = index(nodes),
    S = index(sources),
    F = index(fields);
  const adjacent = new Map(nodes.map((n) => [n.id, []]));
  const cited = new Map(sources.map((s) => [s.id, new Set()]));
  const citedEdges = new Map(sources.map((s) => [s.id, []]));
  for (const n of nodes) for (const id of n.refs) cited.get(id).add(n.id);
  for (const e of edges) {
    adjacent.get(e.from).push(e);
    adjacent.get(e.to).push(e);
    for (const id of e.refs) citedEdges.get(id).push(e);
  }
  const phrase = new Map(
    nodes.map((n) => [
      n.id,
      key(
        [
          n.zh,
          n.en,
          ...n.aliases,
          n.type,
          n.summary,
          n.context,
          n.formula,
          ...n.fields.flatMap((f) => [F.get(f).zh, F.get(f).en]),
        ].join(" "),
      ),
    ]),
  );
  const palette = [
    "#4178a8",
    "#755aa3",
    "#aa682e",
    "#a2435b",
    "#32855f",
    "#238782",
    "#526093",
    "#97522a",
    "#927325",
    "#955996",
    "#aa4650",
    "#586c43",
  ];
  const tone = (id) => palette[fields.findIndex((f) => f.id === id) % palette.length];
  const dot = (f) => `<span class="dot" style="--tone:${tone(f)}">${esc(F.get(f).zh)}</span>`;
  const named = (id) => `<button data-node="${id}">${esc(N.get(id).zh)}</button>`;
  const refLink = (s) =>
    `<a target="_blank" rel="noopener noreferrer" href="${esc(s.url)}">${esc(s.title)} ↗</a>`;
  const other = (e, id) => (e.from === id ? e.to : e.from);
  const heading = (e) => esc(N.get(e.from).zh) + " → " + esc(N.get(e.to).zh);
  const belongs = (id, field) => !field || N.get(id).fields.includes(field);
  const match = (n, q) => belongs(n.id, $("field").value) && phrase.get(n.id).includes(q);
  const initial = "earth-warming";
  let mode = "graph",
    current = initial,
    selected = null,
    trail = [],
    limit = 24,
    pickField = false;
  const graph = graphController($("graph"), go, (e) => {
    inspect(e);
    route(true);
  });
  $("field").innerHTML = option("", "全部学科") + fields.map((f) => option(f.id, f.zh)).join("");
  const filters = {
    lang: "全部语言",
    kind: "资源类型",
    publisher: "出版方 / 机构",
    access: "访问状态",
    level: "阅读难度",
  };
  $("filters").innerHTML = Object.entries(filters)
    .map(([name, title]) => {
      const values = [...new Set(sources.map((s) => s[name]))].sort((a, b) => a.localeCompare(b, "zh"));
      return `<select aria-label="${title}" id="${name}">${option("", title) + values.map((x) => option(x, x)).join("")}</select>`;
    })
    .join("");
  function resource(s, library = false, role = "") {
    const refs = [...cited.get(s.id)],
      links = citedEdges.get(s.id);
    return `<div class="source">
 ${refLink(s)}
 <div class="facts">${role ? "<b>" + role + "</b>" : ""}<span>${esc(s.publisher)}</span><span>${s.lang} · ${esc(s.kind)} · ${s.level}</span><span class="${s.access.startsWith("访问") ? "warn" : ""}">${esc(s.access)}</span></div>
 <p>${esc(s.note)}</p>
 ${library ? '<div class="chips">' + refs.map(named).join("") + "</div>" : ""}
 <details><summary>书目信息与核验记录</summary>
 <p>${esc(s.author || "未署名")} · ${esc(s.date || "日期未确认")}<br>核验于 ${s.verified} · ${esc(s.check)}</p>
 ${s.access.startsWith("访问") ? "<p>已核对相关段落，本机未能确认直达全文。</p>" : ""}
 ${links.length ? '<small>关系依据</small><div class="chips">' + links.map((e) => `<button data-edge="${edges.indexOf(e)}">${heading(e)}</button>`).join("") + "</div>" : ""}
 </details></div>`;
  }
  function inspect(e) {
    selected = e;
    document
      .querySelectorAll(".relation")
      .forEach((row) => row.classList.toggle("selected", !!e && +row.dataset.i === edges.indexOf(e)));
    $("inspection").innerHTML = e
      ? `<b>${esc(e.type)}　${heading(e)}</b><p>${esc(e.why)}</p>
 <div class="chips">${[e.from, e.to]
   .filter((id) => id !== current)
   .map(named)
   .join("")}<button id="dismiss">取消高亮</button></div>
 <details><summary>查看依据（${e.refs.length}）</summary>${e.refs.map((id) => resource(S.get(id))).join("")}</details>`
      : "选择节点阅读，点连线查依据。虚线连接不同主学科。拖动平移，滚轮缩放。";
  }
  function entry() {
    const n = N.get(current),
      links = adjacent.get(current);
    $("entry").innerHTML =
      `<div class="eyebrow">${n.fields.map((f) => `<button data-field="${f}">${dot(f)}</button>`).join("")}<span>${esc(n.type)}</span></div>
 <h2>${esc(n.zh)}</h2><div class="en" lang="en">${esc(n.en)}</div>
 <p>${esc(n.summary)}</p>
 ${n.formula ? '<p class="formula">' + esc(n.formula) + "</p>" : ""}
 <p>${esc(n.context)}</p>
 ${n.aliases.length ? "<small>别名与检索词　" + esc(n.aliases.join(" · ")) + "</small>" : ""}
 <h3>出处与延伸阅读</h3>
 ${n.refs.map((id, i) => resource(S.get(id), false, i === 0 ? "先读" : S.get(id).kind === "评论" ? "评论视角" : S.get(id).kind === "原始文献" ? "回到原文" : "延伸")).join("")}
 <h3>关联条目 · ${links.length}</h3>
 ${links
   .map(
     (e) => `<div class="relation" data-i="${edges.indexOf(e)}">
 <div class="chips">${named(other(e, current))}<button data-edge="${edges.indexOf(e)}">${esc(e.type)} · 查依据</button></div><p>${esc(e.why)}</p></div>`,
   )
   .join("")}`;
  }
  function draw() {
    const f = $("field").value;
    const data = neighborhood(current, +$("depth").value, adjacent, (id) => belongs(id, f));
    if (!data.links.has(selected)) selected = null;
    $("graph").setAttribute("data-size", data.distance.size > 7 ? "wide" : "local");
    graph.draw(current, data, N, tone, selected);
    const visible = new Set([...data.distance.keys()].map((id) => N.get(id).fields[0]));
    document.querySelector(".legend").innerHTML =
      [...visible].map(dot).join("") +
      `<span>${data.distance.size} 个节点 · ${data.links.size} 条关系</span>`;
    inspect(selected);
  }
  function atlas(q) {
    const f = $("field").value;
    if (!f && !q) {
      $("index").innerHTML =
        '<div class="overview">' +
        fields
          .map((field) => {
            const items = nodes.filter((n) => n.fields[0] === field.id);
            const examples = items
              .slice()
              .sort((a, b) => adjacent.get(b.id).length - adjacent.get(a.id).length)
              .slice(0, 3);
            return `<button class="subject" data-field="${field.id}"><b>${dot(field.id)}</b><small>${field.en} · 主收录 ${items.length} 条</small><span>${examples.map((n) => esc(n.zh)).join(" · ")}</span></button>`;
          })
          .join("") +
        "</div>";
      $("message").textContent =
        fields.length +
        " 门学科 · " +
        nodes.length +
        " 个条目 · " +
        edges.length +
        " 条关系。选择学科后也会列出交叉条目。";
      return;
    }
    const rows = nodes
      .filter((n) => match(n, q))
      .sort((a, b) => Number(b.fields[0] === f) - Number(a.fields[0] === f));
    $("message").textContent = (f ? F.get(f).zh : "检索结果") + " · " + rows.length + " 条，含交叉收录";
    $("index").innerHTML =
      '<div id="entries">' +
      rows
        .map(
          (n) => `<div class="catalog">
 <div class="facts">${n.fields.map(dot).join("")} · ${esc(n.type)}</div>
 ${named(n.id)} <small>${esc(n.en)}</small><p>${esc(n.summary)}</p>
 <small>邻接 · ${adjacent
   .get(n.id)
   .slice(0, 3)
   .map((e) => esc(N.get(other(e, n.id)).zh))
   .join(" / ")}</small>
 </div>`,
        )
        .join("") +
      "</div>";
  }
  function library(q) {
    const field = $("field").value;
    const list = sources.filter((s) => {
      if (Object.keys(filters).some((k) => $(k).value && $(k).value !== s[k])) return false;
      const ids = [...cited.get(s.id)];
      if (field && !ids.some((id) => belongs(id, field))) return false;
      return (
        !q ||
        key(
          [
            s.title,
            s.author,
            s.publisher,
            s.note,
            ...ids.flatMap((id) => [N.get(id).zh, N.get(id).en, ...N.get(id).aliases]),
          ].join(" "),
        ).includes(q)
      );
    });
    $("message").textContent =
      "找到 " +
      list.length +
      " / " +
      sources.length +
      " 项资料。阅读难度为编辑判断，访问状态取自核验当日。";
    $("shelf").innerHTML = list
      .slice(0, limit)
      .map((s) => resource(s, true))
      .join("");
    $("more").hidden = list.length <= limit;
  }
  function search() {
    const q = key($("query").value);
    $("results").hidden = true;
    if (mode === "atlas") return atlas(q);
    if (mode === "library") return library(q);
    $("message").textContent = "";
    if (!q && !pickField) {
      if ($("field").value)
        $("message").textContent =
          "图中保留中心条目，仅展开与「" + F.get($("field").value).zh + "」相关的邻居。";
      return;
    }
    const list = nodes.filter((n) => match(n, q));
    list.sort(
      (a, b) => Number(key(b.zh) === q || key(b.en) === q) - Number(key(a.zh) === q || key(a.en) === q),
    );
    $("message").textContent = list.length
      ? "找到 " + list.length + " 个条目 · 选择后以该条目为中心"
      : "没有匹配条目，请换一个关键词或清除筛选。";
    $("results").hidden = !list.length;
    $("results").innerHTML = list
      .map(
        (n) =>
          `<button class="match" data-node="${n.id}">${esc(n.zh)}<small>${esc(n.en)} · ${F.get(n.fields[0]).zh}</small></button>`,
      )
      .join("");
    $("results").scrollTop = 0;
  }
  function show() {
    pickField = false;
    for (const [page, id] of Object.entries({ graph: "workspace", atlas: "index", library: "library" }))
      $(id).hidden = page !== mode;
    for (const b of $("modes").children) b.setAttribute("aria-current", b.dataset.mode === mode);
    $("query").placeholder = mode === "library" ? "检索题名、作者、机构或条目" : "检索中文、英文或别名";
    $("back").disabled = !trail.length;
    document.title = (mode === "graph" ? N.get(current).zh + " · " : "") + "世界知识图谱 · Stray";
    search();
    if (mode === "graph") {
      entry();
      draw();
    }
  }
  function route(replace = false) {
    const hash = mode === "graph" ? current : mode;
    const state = {
      current,
      mode,
      trail: [...trail],
      field: $("field").value,
      query: $("query").value,
      edge: edges.indexOf(selected),
      depth: $("depth").value,
      filters: Object.fromEntries(Object.keys(filters).map((k) => [k, $(k).value])),
    };
    history[replace ? "replaceState" : "pushState"](state, "", "#" + hash);
  }
  function restore() {
    const hash = location.hash.slice(1),
      state = history.state;
    current = state?.current || (N.has(hash) ? hash : initial);
    mode = state?.mode || (["library", "atlas"].includes(hash) ? hash : "graph");
    trail = state?.trail || [];
    selected = edges[state?.edge] || null;
    $("field").value = state?.field || "";
    $("query").value = state?.query || "";
    $("depth").value = state?.depth || "1";
    for (const k in filters) $(k).value = state?.filters?.[k] || "";
    show();
  }
  function go(id, e = null, back = false) {
    if (!back && current !== id && trail.length > 99) trail.shift();
    if (!back && current !== id) trail.push(current);
    selected = e;
    current = id;
    mode = "graph";
    $("query").value = "";
    if (e || !belongs(id, $("field").value)) $("field").value = "";
    show();
    route();
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  function clear() {
    $("field").value = "";
    $("query").value = "";
    for (const k in filters) $(k).value = "";
    limit = 24;
    selected = null;
    show();
    route(true);
  }
  $("main").addEventListener("click", (event) => {
    const b = event.target.closest("button");
    if (!b) return;
    const { mode: next, node, field, edge } = b.dataset;
    if (next) {
      mode = next;
      selected = null;
      show();
      route();
      window.scrollTo({ top: 0, behavior: "instant" });
    } else if (node) go(node);
    else if (field) {
      mode = "atlas";
      $("field").value = field;
      $("query").value = "";
      show();
      route();
      window.scrollTo({ top: 0, behavior: "instant" });
    } else if (edge !== undefined) {
      const e = edges[+edge];
      go(mode === "graph" && [e.from, e.to].includes(current) ? current : e.from, e);
    } else if (b.id === "dismiss") {
      graph.highlight(null);
      inspect(null);
      route(true);
    }
  });
  $("clear").onclick = clear;
  $("query").oninput = () => {
    limit = 24;
    search();
    route(true);
  };
  $("query").onkeydown = (e) => {
    if (e.key === "Escape") clear();
    if (!e.isComposing && e.key === "Enter" && mode === "graph" && !$("results").hidden)
      $("results").querySelector("button")?.click();
  };
  $("field").onchange = () => {
    pickField = !!$("field").value;
    limit = 24;
    selected = null;
    search();
    if (mode === "graph") draw();
    route(true);
  };
  $("filters").onchange = () => {
    limit = 24;
    search();
    route(true);
  };
  $("more").onclick = () => {
    limit += 24;
    search();
  };
  $("depth").onchange = () => {
    draw();
    route(true);
  };
  $("back").onclick = () => {
    if (trail.length) go(trail.pop(), null, true);
  };
  $("plus").onclick = () => graph.scale(1.25);
  $("minus").onclick = () => graph.scale(0.8);
  $("home").onclick = graph.reset;
  $("discover").onclick = () => {
    const pool = edges.filter(
      (e) => N.get(e.from).fields[0] !== N.get(e.to).fields[0] && e.from !== current,
    );
    const e = pool[Math.floor(Math.random() * pool.length)];
    $("depth").value = "1";
    go(e.from, e);
  };
  window.onpopstate = restore;
  restore();
  route(true);
  new ResizeObserver(() => {
    if (mode === "graph") draw();
  }).observe($("graph"));
}
