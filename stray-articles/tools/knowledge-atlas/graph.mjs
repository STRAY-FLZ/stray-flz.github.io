// 可见图是从当前条目出发的邻接子图。二度节点只布局一次，保留多条抵达路径。
export function neighborhood(root, depth, adjacent, allowed) {
  const distance = new Map([[root, 0]]),
    links = new Set(),
    children = new Map();
  for (const [id, d] of distance) {
    if (d >= depth) continue;
    for (const edge of adjacent.get(id)) {
      const other = edge.from === id ? edge.to : edge.from;
      if (!allowed(other) && other !== root) continue;
      links.add(edge);
      if (!distance.has(other)) {
        distance.set(other, d + 1);
        if (!children.has(id)) children.set(id, []);
        children.get(id).push(other);
      }
    }
  }
  return { distance, links, children };
}
function layout(root, { distance, children }, narrow) {
  const pos = new Map([[root, [0, 0]]]),
    first = children.get(root) || [];
  if (distance.size === first.length + 1) {
    first.forEach((id, i) => {
      const a = (2 * Math.PI * i) / first.length + (first.length % 2 ? -Math.PI / 2 : 0);
      pos.set(id, [Math.cos(a) * (narrow ? 160 : 245), Math.sin(a) * (narrow ? 178 : 151)]);
    });
  } else {
    // 两侧按子树叶数留出纵向空间，避免二度节点遮住直接邻居。
    const rows = (id) => Math.max(1, children.get(id)?.length || 0);
    for (const side of [-1, 1]) {
      const list = first.filter((_, i) => i % 2 === (side + 1) / 2);
      const total = list.reduce((sum, id) => sum + rows(id), 0);
      let y = -(total - 1) * 44;
      for (const id of list) {
        pos.set(id, [side * 202, y + 44 * (rows(id) - 1)]);
        children.get(id)?.forEach((child, i) => pos.set(child, [side * 405, y + i * 88]));
        y += rows(id) * 88;
      }
    }
  }
  return pos;
}
const ns = "http://www.w3.org/2000/svg";
function el(parent, name, attrs = {}, label) {
  const child = document.createElementNS(ns, name);
  for (const [key, value] of Object.entries(attrs)) child.setAttribute(key, value);
  if (label != null) child.textContent = label;
  parent.append(child);
  return child;
}
function activate(group, action) {
  group.onclick = action;
  group.onkeydown = (e) => {
    if (["Enter", " "].includes(e.key)) {
      e.preventDefault();
      action();
    }
  };
}
export function graphController(svg, go, inspect) {
  let zoom = 1,
    x = 0,
    y = 0,
    width,
    height,
    base,
    drag,
    block = false;
  function update() {
    const w = width / zoom,
      h = height / zoom;
    svg.setAttribute("viewBox", [x - w / 2, y - h / 2, w, h].join(" "));
  }
  function scale(factor, event) {
    const next = Math.max(0.55, Math.min(4, zoom * factor));
    if (event) {
      const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse());
      x = p.x + ((x - p.x) * zoom) / next;
      y = p.y + ((y - p.y) * zoom) / next;
    }
    zoom = next;
    update();
  }
  function reset() {
    zoom = 1;
    x = 0;
    y = 0;
    update();
  }
  svg.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      scale(Math.exp(-e.deltaY * 0.001), e);
    },
    { passive: false },
  );
  svg.onpointerdown = (e) => {
    if (e.button !== 0) return;
    block = false;
    drag = { id: e.pointerId, a: e.clientX, b: e.clientY, x, y, unit: svg.getScreenCTM().a };
  };
  svg.onpointermove = (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.a,
      dy = e.clientY - drag.b;
    if (Math.hypot(dx, dy) < 4 && !block) return;
    block = true;
    svg.setPointerCapture(e.pointerId);
    x = drag.x - dx / drag.unit;
    y = drag.y - dy / drag.unit;
    update();
  };
  svg.onpointercancel = svg.onpointerup = () => (drag = null);
  svg.addEventListener(
    "click",
    (e) => {
      if (block) {
        e.stopPropagation();
        block = false;
      }
    },
    true,
  );
  function highlight(edge) {
    for (const [ref, g] of base) {
      const hot = ref === edge || ref === edge?.from || ref === edge?.to;
      g.classList.toggle("hot", hot);
      g.classList.toggle("dim", !!edge && !hot);
    }
  }
  function draw(root, graph, byId, tone, selected) {
    svg.replaceChildren();
    base = new Map();
    const narrow = svg.clientWidth < 540,
      pos = layout(root, graph, narrow);
    width =
      2 *
      Math.max(
        ...Array.from(pos.values(), (p) => Math.abs(p[0]) + (narrow ? 94 : 101)),
        narrow ? 222 : 305,
      );
    height = 2 * Math.max(...Array.from(pos.values(), (p) => Math.abs(p[1]) + 70), 185);
    reset();
    for (const edge of graph.links) {
      const a = byId.get(edge.from),
        b = byId.get(edge.to);
      const [x1, y1] = pos.get(a.id),
        [x2, y2] = pos.get(b.id);
      const label = a.zh + " → " + b.zh + " · " + edge.type;
      const group = el(svg, "g", { class: "edge", tabindex: 0, role: "button", "aria-label": label });
      base.set(edge, group);
      el(group, "title", {}, label + "：" + edge.why);
      const d = "M" + x1 + " " + y1 + " L" + x2 + " " + y2;
      el(group, "path", { d, class: "link" + (a.fields[0] === b.fields[0] ? "" : " cross") });
      el(group, "path", { d, class: "link hit" });
      if (!narrow && graph.distance.size <= 7 && (edge.from === root || edge.to === root)) {
        const r = edge.from === root ? 0.59 : 0.41;
        el(group, "text", { x: x1 * (1 - r) + x2 * r, y: y1 * (1 - r) + y2 * r + 4 }, edge.type);
      }
      activate(group, () => {
        highlight(edge);
        inspect(edge);
      });
    }
    for (const [id, [cx, cy]] of pos) {
      const n = byId.get(id),
        d = graph.distance.get(id);
      const g = el(svg, "g", {
        class: "node " + ["root", "near", "far"][d],
        role: "button",
        tabindex: 0,
        "aria-label": n.zh,
        transform: "translate(" + cx + " " + cy + ")",
        style: "--tone:" + tone(n.fields[0]),
      });
      base.set(id, g);
      el(g, "title", {}, n.zh + " · " + n.en);
      el(g, "circle", { r: [29, 20, 14][d], class: "halo" });
      el(g, "circle", { r: [15, 10, 7][d] });
      const chars = Array.from(n.zh),
        max = narrow ? 7 : d === 0 ? 8 : 10,
        split = chars.length > max ? Math.ceil(chars.length / 2) : max;
      for (let i = 0; i < chars.length; i += split)
        el(
          g,
          "text",
          { y: (d === 0 ? 45 : 31) + (i ? (narrow ? 30 : 24) : 0) },
          chars.slice(i, i + split).join(""),
        );
      activate(g, () => (id === root ? (highlight(null), inspect(null)) : go(id)));
    }
    // 条目全名优先。拥挤时隐藏线上的简写，点线仍可查类型与依据。
    const boxes = [...svg.querySelectorAll(".node text")].map((t) => t.getBoundingClientRect());
    for (const t of svg.querySelectorAll(".edge text")) {
      const a = t.getBoundingClientRect();
      if (
        boxes.some(
          (b) =>
            a.left < b.right + 4 && a.right > b.left - 4 && a.top < b.bottom + 2 && a.bottom > b.top - 2,
        )
      )
        t.remove();
      else boxes.push(a);
    }
    highlight(selected);
  }
  return { draw, reset, scale, highlight };
}
