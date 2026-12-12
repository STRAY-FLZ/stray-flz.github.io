import { I, add } from "./math.mjs";
import { camera, render } from "./view.mjs";
import { observe } from "./observe.mjs";
import { presets } from "./presets.mjs";
const $ = (id) => document.getElementById(id),
  canvas = document.querySelector("canvas");
const layers = {
  grid: "原网格",
  warp: "变换网格",
  vectors: "向量",
  mapped: "向量的像",
  columns: "A 的列",
  basis: "基 C 与像",
  sum: "线性组合",
  poly: "向量端点连线",
  round: "单位圆 / 球",
  box: "单位方 / 立方",
  kernel: "核 · 输入",
  image: "像 · 输出",
  eigen: "特征空间",
  system: "线性方程",
  projection: "正交投影",
  complement: "正交补",
  gs: "正交化",
  form: "二次型",
  surface: "曲面 (二维型)",
  trail: "迭代轨迹",
};
const objects = {
  A: "矩阵 A",
  B: "矩阵 B",
  V: "向量与系数",
  C: "基矩阵 C",
  system: "方程组",
  projection: "投影目标",
  Q: "二次型 Q",
  steps: "迭代次数",
};
const options = (obj) =>
  Object.entries(obj)
    .map(([key, label]) => '<option value="' + key + '">' + label + "</option>")
    .join("");
$("edit").innerHTML = options(objects);
$("preset").innerHTML = options(presets.map((p) => p.name));
let s, view, frame, last, drag;
function stop() {
  cancelAnimationFrame(frame);
  frame = 0;
  $("play").textContent = "播放";
}
function load(index, dim) {
  stop();
  const p = presets[index],
    n = dim || p.A.length;
  const resize = (A = []) => I(n).map((r, i) => r.map((x, j) => A[i]?.[j] ?? x));
  const V = (
    p.V || [
      [1.5, 1, 1],
      [-1, 1.5, 0],
    ]
  ).map((v) => I(n).map((_, i) => v[i] ?? 0));
  s = {
    n,
    V,
    A: resize(p.A),
    B: resize(p.B),
    C: resize(p.C),
    Q: resize(
      p.Q || [
        [1, 0],
        [0, -1],
      ],
    ),
    R: resize(p.A),
    b: I(n).map((_, i) => p.b?.[i] ?? 1),
    link: true,
    derive: false,
    coeff: V.map(() => 1),
    hidden: [],
    selected: 0,
    target: p.target ?? (V.length > 1 ? "1" : "0"),
    steps: 12,
    t: 1,
    mode: p.mode || "A",
    focus: "",
    alpha: 0.85,
    cam: camera(),
    pan: false,
    L: Object.fromEntries(("grid " + p.layers).split(" ").map((k) => [k, true])),
  };
  $("after").hidden = true;
  $("split").className = "";
  canvas.parentNode.classList.remove("split");
  $("dim").value = n;
  $("mode").value = s.mode;
  $("alpha").value = s.alpha;
  $("pan").className = "";
  $("edit").value = p.edit || "A";
  controls();
  editor();
  draw();
}
function controls() {
  $("layers").innerHTML = Object.entries(layers)
    .filter(([k]) => k !== "surface" || s.n === 2)
    .map(
      ([k, name]) =>
        `<label><input type="checkbox" value="${k}" ${s.L[k] ? "checked" : ""}>${name}</label>`,
    )
    .join("");
}
function editor() {
  $("warning").textContent = "";
  const key = $("edit").value;
  function fields(id, rows, title) {
    const columns = Math.min(3, rows[0].length);
    const inputs = rows.flatMap((row, i) =>
      row.map(
        (x, j) =>
          `<input type="number" required min="-100" max="100" step="any" aria-label="${id} ${i + 1} ${j + 1}" data-pos="${[id, i, j]}" value="${x}">`,
      ),
    );
    return `<div>${title}<div class="matrix" style="grid-template-columns:repeat(${columns},1fr)">${inputs.join("")}</div></div>`;
  }
  const check = (key, name) =>
    `<div><label><input type="checkbox" data-check="${key}" ${s[key] ? "checked" : ""}>${name}</label></div>`;
  let html;
  const vectors = s.V.map((_, i) => "v" + (i + 1));
  if (key === "V") {
    const i = s.selected;
    html =
      `<div class="row">
      <select aria-label="选中向量" id="choose">${options(vectors)}</select>
      <button id="create" ${s.V.length >= 6 ? "disabled" : ""}>新增</button>
      <button id="remove" ${s.V.length <= 1 ? "disabled" : ""}>移除</button>
      <button id="hide">${s.hidden[i] ? "显示" : "隐藏"}</button></div>` +
      fields("V", [s.V[i]], "欧氏坐标") +
      fields("coeff", [s.coeff], "组合系数（依次对应各向量）");
  } else if (key === "system") {
    html =
      check("link", "使用当前 Mx = b") +
      (s.link ? "" : fields("R", s.R, "独立系数矩阵")) +
      fields("b", [s.b], "右端 b");
  } else if (key === "projection") {
    const targets = { ...vectors.map((v) => "方向 " + v), plane: "C 前两列张成空间", image: "M 的像" };
    html = `<div>将 ${vectors[s.selected]} 投影到 <select aria-label="投影目标" id="target">${options(targets)}</select></div>`;
  } else if (key === "steps") {
    html = `<div>步数 <input id="steps" type="number" required min="1" max="100" value="${s.steps}"></div>`;
  } else if (key === "Q") {
    html = check("derive", "从 M 取对称部分") + (s.derive ? "" : fields("Q", s.Q, "对称矩阵 Q"));
  } else {
    html = fields(key, s[key], key === "C" ? '列为基向量 · <button id="standard">标准基</button>' : key);
  }
  $("inputs").innerHTML = html;
  if ($("choose")) $("choose").value = s.selected;
  if ($("target")) $("target").value = s.target;
}
function draw() {
  const d = observe(s);
  view = render(canvas, s, d);
  if (s.split) render($("after"), s, d, true);
  $("notes").innerHTML = d.notes;
  if ($("stats").innerHTML !== d.stats) $("stats").innerHTML = d.stats;
  $("time").value = s.t;
  const discrete = ["iter", "gs"].includes(s.mode);
  $("progress").textContent = discrete
    ? "k = " + Math.round(s.t * (s.mode === "gs" ? s.V.length : s.steps))
    : Math.round(s.t * 100) + "%";
  const path = discrete
    ? "M = A"
    : (s.mode === "AB" ? "先 B 后 A · " : s.mode === "BA" ? "先 A 后 B · " : "") +
      "可视化路径 (1−t)I + tT，中间态未必保留目标性质";
  $("hint").textContent =
    (s.split ? "在原像一侧操作，同步相机。" : "") +
    (s.n === 3 ? "网格取 xy 平面。" : "") +
    path +
    "。" +
    (view.three ? "拖空白旋转，平移键切换。" : "拖空白平移。") +
    "拖圆点编辑，滚轮缩放。";
}
$("inputs").oninput = (e) => {
  const el = e.target;
  const tiny =
    el.type === "number" && Math.abs(el.valueAsNumber) > 0 && Math.abs(el.valueAsNumber) < 1e-12;
  el.setCustomValidity(tiny ? "数值过小" : "");
  if (!el.validity.valid) {
    $("warning").textContent =
      el.id === "steps"
        ? "步数应为 1 至 100 的整数。"
        : "请输入 −100 到 100 的数，非零绝对值至少为 10⁻¹²。沿用上次有效值。";
    return;
  }
  $("warning").textContent = "";
  if (el.dataset.pos) {
    const [id, i, j] = el.dataset.pos.split(","),
      x = el.valueAsNumber;
    if (id === "V") s.V[s.selected][j] = x;
    else if (id === "b" || id === "coeff") s[id][j] = x;
    else {
      s[id][i][j] = x;
      if (id === "Q" && i !== j) {
        s.Q[j][i] = x;
        document.querySelector('[data-pos="Q,' + j + "," + i + '"]').value = x;
      }
    }
  } else if (el.dataset.check) {
    s[el.dataset.check] = el.checked;
    editor();
  } else if (el.id === "choose") {
    s.selected = +el.value;
    editor();
  } else if (el.id === "steps") s.steps = +el.value;
  else if (el.id === "target") s.target = el.value;
  draw();
};
$("inputs").onclick = (e) => {
  const i = s.selected;
  switch (e.target.id) {
    case "create":
      if (s.V.length >= 6) return;
      s.selected = s.V.length;
      s.V.push(I(s.n)[s.selected % s.n]);
      s.coeff.push(1);
      break;
    case "remove":
      for (const a of [s.V, s.hidden, s.coeff]) a.splice(i, 1);
      s.selected = 0;
      s.target = "0";
      break;
    case "hide":
      s.hidden[i] = !s.hidden[i];
      break;
    case "standard":
      s.C = I(s.n);
      break;
    default:
      return;
  }
  editor();
  draw();
};
$("layers").onchange = (e) => {
  const k = e.target.value,
    enabled = e.target.checked;
  s.focus = "";
  s.L[k] = enabled;
  if (enabled) {
    const parent = { surface: "form", complement: "projection" }[k];
    if (parent) s.L[parent] = true;
    const key = {
      basis: "C",
      columns: "A",
      projection: "projection",
      complement: "projection",
      form: "Q",
      surface: "Q",
      system: "system",
      trail: "steps",
      sum: "V",
      vectors: "V",
      gs: "V",
      poly: "V",
    }[k];
    if (key) {
      $("edit").value = key;
      editor();
    }
  } else if (k === "form") s.L.surface = false;
  else if (k === "projection") s.L.complement = false;
  controls();
  draw();
};
$("edit").onchange = () => {
  const key = $("edit").value;
  const layer = {
    C: "basis",
    Q: "form",
    system: "system",
    projection: "projection",
    steps: "trail",
    V: "vectors",
  }[key];
  if (layer) s.L[layer] = true;
  controls();
  editor();
  draw();
};
$("stats").onclick = (e) => {
  const key = e.target.dataset.key;
  if (key) {
    s.focus = s.focus === key ? "" : key;
    draw();
  }
};
$("mode").onchange = (e) => {
  stop();
  s.mode = e.target.value;
  s.t = 1;
  s.focus = "";
  if (s.mode === "iter") s.L.trail = true;
  if (s.mode === "gs") s.L.gs = true;
  $("edit").value = { AB: "B", BA: "B", iter: "steps", gs: "V" }[s.mode] || "A";
  controls();
  editor();
  draw();
};
$("preset").onchange = () => load(+$("preset").value);
$("reset").onclick = () => load(+$("preset").value, s.n);
$("dim").onchange = (e) => {
  stop();
  const n = +e.target.value;
  // 保留公共坐标块，升维时在新轴上扩展恒等作用。
  const resize = (v) => I(n).map((_, i) => v[i] ?? 0);
  for (const key of ["A", "B", "C", "R", "Q"])
    s[key] = I(n).map((r, i) => r.map((x, j) => s[key][i]?.[j] ?? x));
  s.V = s.V.map(resize);
  s.b = resize(s.b);
  s.n = n;
  s.cam = camera();
  s.L.surface = false;
  s.focus = "";
  controls();
  editor();
  draw();
};
$("alpha").oninput = (e) => {
  s.alpha = +e.target.value;
  draw();
};
$("time").oninput = (e) => {
  stop();
  s.t = +e.target.value;
  draw();
};
function tick(now) {
  s.t = Math.min(1, s.t + ((now - last) * parseFloat($("speed").value)) / 4500);
  last = now;
  draw();
  if (s.t === 1) stop();
  else frame = requestAnimationFrame(tick);
}
function play() {
  if (s.t === 1) s.t = 0;
  last = performance.now();
  $("play").textContent = "暂停";
  frame = requestAnimationFrame(tick);
}
$("play").onclick = () => (frame ? stop() : play());
$("again").onclick = () => {
  stop();
  s.t = 0;
  play();
};
function zoom(f) {
  s.cam.zoom = Math.max(0.15, Math.min(8, s.cam.zoom * f));
  draw();
}
$("split").onclick = () => {
  s.split = !s.split;
  $("after").hidden = !s.split;
  canvas.parentNode.classList.toggle("split", s.split);
  $("split").classList.toggle("active", s.split);
  draw();
};
$("minus").onclick = () => zoom(0.8);
$("plus").onclick = () => zoom(1.25);
$("home").onclick = () => {
  s.cam = camera();
  draw();
};
$("pan").onclick = () => {
  s.pan = !s.pan;
  $("pan").classList.toggle("active", s.pan);
};
$("after").onwheel = canvas.onwheel = (e) => {
  e.preventDefault();
  zoom(Math.exp(-e.deltaY * 0.001));
};
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId);
  const hit = view.handles.findLast((h) => Math.hypot(h.x - e.offsetX, h.y - e.offsetY) < 13);
  drag = { x: e.clientX, y: e.clientY, cam: { ...s.cam }, hit };
  if (hit) {
    const [key, i] = hit.key;
    if (key === "V") s.selected = i;
    $("edit").value = key;
    editor();
    draw();
  }
};
canvas.onpointermove = (e) => {
  if (!drag) return;
  const dx = e.clientX - drag.x,
    dy = e.clientY - drag.y,
    { cam, hit } = drag;
  if (hit) {
    const [key, i] = hit.key;
    const v = add(add(hit.v, view.axes[0], dx / view.u), view.axes[1], -dy / view.u).map((x) =>
      Math.max(-100, Math.min(100, +x.toFixed(3))),
    );
    if (key === "V") s.V[i] = v;
    else v.forEach((x, j) => (s[key][j][i] = x));
    editor();
  } else if (view.three && !s.pan && !e.shiftKey) {
    s.cam.yaw = cam.yaw + dx * 0.01;
    s.cam.pitch = Math.max(-1.54, Math.min(1.54, cam.pitch + dy * 0.01));
  } else {
    s.cam.x = cam.x + dx;
    s.cam.y = cam.y + dy;
  }
  draw();
};
canvas.onlostpointercapture = canvas.onpointercancel = canvas.onpointerup = () => (drag = null);
load(0);
new ResizeObserver(draw).observe(canvas);
new MutationObserver(draw).observe(document.documentElement, { attributeFilter: ["data-theme"] });
