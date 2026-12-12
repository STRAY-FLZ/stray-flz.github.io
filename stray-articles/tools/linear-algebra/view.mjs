import { I, T, apply, scale, add, dot, norm, fmt, vec } from "./math.mjs";
export const camera = () => ({ x: 0, y: 0, yaw: 0.61, pitch: 0.46, zoom: 1 });
const samples = (n, fn) => Array.from({ length: n + 1 }, (_, i) => fn(i / n));
// 正交投影。行向量为相机的右方与上方，拖动时用同一组单位向量还原屏幕位移。
export function render(canvas, s, d, afterOnly = false) {
  const c = canvas.getContext("2d"),
    w = canvas.clientWidth,
    h = canvas.clientHeight,
    k = Math.min(devicePixelRatio, 2);
  if (canvas.width !== Math.round(w * k) || canvas.height !== Math.round(h * k)) {
    canvas.width = Math.round(w * k);
    canvas.height = Math.round(h * k);
  }
  c.setTransform(k, 0, 0, k, 0, 0);
  c.clearRect(0, 0, w, h);
  const { cam, n, L, V, C, selected, alpha } = s,
    { M, focus } = d;
  const originalOnly = s.split && !afterOnly;
  const surface = n === 2 && L.surface && L.form,
    three = n === 3 || surface;
  const { sin, cos, PI } = Math,
    a = cam.yaw,
    b = cam.pitch,
    u = (Math.min(w, h) * cam.zoom) / 7;
  const axes = three
    ? [
        [cos(a), -sin(a), 0],
        [sin(a) * sin(b), cos(a) * sin(b), cos(b)],
      ]
    : I(2);
  const screen = (v) => [w / 2 + cam.x + u * dot(v, axes[0]), h / 2 + cam.y - u * dot(v, axes[1])];
  const css = getComputedStyle(canvas),
    color = (name) => css.getPropertyValue("--" + name).trim();
  const [blue, orange, green, purple, ink, muted, line] = [
    "original",
    "mapped",
    "green",
    "violet",
    "ink",
    "muted",
    "line",
  ].map(color);
  const handles = [],
    labels = [],
    zero = V[0].map(() => 0),
    E = I(n),
    span = Math.min(500, (w + h + Math.abs(cam.x) + Math.abs(cam.y)) / u);
  function stroke(points, col, width = 1, opacity = 1, dash = false, fill = 0) {
    c.save();
    c.beginPath();
    for (const p of points) {
      const [x, y] = screen(p);
      if (!Number.isFinite(x + y)) {
        c.restore();
        return;
      }
      c.lineTo(x, y);
    }
    c.strokeStyle = c.fillStyle = col;
    c.lineWidth = width;
    c.globalAlpha = opacity;
    if (dash) c.setLineDash([6, 5]);
    c.stroke();
    if (fill) {
      c.globalAlpha = fill * opacity;
      c.fill();
    }
    c.restore();
  }
  function label(p, text, col) {
    const [x, y] = screen(p);
    c.font = "13px Segoe UI, sans-serif";
    if (x < 0 || x > w || y < 0 || y > h) return;
    const width = c.measureText(text).width;
    const left = Math.max(4, Math.min(w - width - 5, x + 9));
    for (const offset of [-10, 16, -28, 34, -46]) {
      const top = y + offset;
      if (
        top < 15 ||
        top > h - 5 ||
        labels.some(([l, t, r]) => Math.abs(t - top) < 17 && l < left + width + 4 && r > left - 4)
      )
        continue;
      labels.push([left, top, left + width]);
      c.fillStyle = color("surface");
      c.globalAlpha = 0.88;
      c.fillRect(left - 2, top - 13, width + 4, 17);
      c.globalAlpha = 1;
      c.fillStyle = col;
      c.fillText(text, left, top);
      break;
    }
  }
  function point(v, col, r = 4) {
    c.beginPath();
    c.arc(...screen(v), r, 0, 2 * PI);
    c.fillStyle = col;
    c.fill();
  }
  function arrow(v, name, col, key = null, start = zero, dash = false, opacity = 1, width = 2.3) {
    stroke([start, v], col, width, opacity, dash);
    const [x, y] = screen(v),
      [x0, y0] = screen(start);
    if (Math.hypot(x - x0, y - y0) > 12) {
      c.save();
      c.translate(x, y);
      c.rotate(Math.atan2(y - y0, x - x0));
      c.fillStyle = col;
      c.globalAlpha = opacity;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(-12, 5);
      c.lineTo(-12, -5);
      c.fill();
      c.restore();
    }
    if (key) {
      handles.push({ x, y, key, v });
      point(v, col, 5);
      point(v, color("surface"), 2);
    }
    if (name) label(v, name, col);
  }
  function space(basis, name, col, origin = zero, hot = false) {
    const size = hot ? 5 : 2.4;
    if (!basis.length) point(origin, col, hot ? 8 : 5);
    else if (basis.length === 1)
      stroke(
        [-span, span].map((t) => add(origin, basis[0], t)),
        col,
        size,
        0.88,
      );
    else if (basis.length === n) {
      c.fillStyle = col;
      c.globalAlpha = hot ? 0.17 : 0.065;
      c.fillRect(0, 0, w, h);
      c.globalAlpha = 1;
    } else {
      const p = (x, y) => add(add(origin, basis[0], x), basis[1], y);
      stroke(
        [p(-3, -3), p(3, -3), p(3, 3), p(-3, 3), p(-3, -3)],
        col,
        size,
        0.8,
        false,
        hot ? 0.32 : 0.14,
      );
    }
    label(basis.length ? add(origin, basis[0], 1.85) : origin, name, col);
  }
  function grid(A, col, opacity) {
    const range = Math.min(40, Math.ceil(span));
    for (let i = 0; i < 2; i++)
      for (let j = -range; j <= range; j++) {
        const ends = [-range, range].map((t) => apply(A, add(scale(E[i], t), E[1 - i], j)));
        stroke(ends, col, j ? 1 : 1.6, opacity);
      }
  }
  if (L.grid && !afterOnly) grid(E, line, 1);
  if (L.warp && M && !originalOnly) grid(M, orange, 0.32 * alpha);
  const unit = three ? I(3) : E;
  unit.forEach((axis, i) => {
    stroke([scale(axis, -span), scale(axis, span)], muted, 1.1, 0.8);
    const length = Math.hypot(...apply(axes, axis));
    if (length < 0.12) return;
    const t =
      Math.min((w / 2 - 25) / Math.abs(dot(axis, axes[0])), (h / 2 - 26) / Math.abs(dot(axis, axes[1]))) /
      u;
    label(scale(axis, t), "xyz"[i], ink);
    if (u * length > 26) label(axis, "1", muted);
  });
  if (d.Q && L.form && !afterOnly) {
    const q = (v) => dot(v, apply(d.Q, v));
    if (surface) {
      for (let i = 0; i < 2; i++)
        for (let j = -20; j <= 20; j++) {
          stroke(
            samples(60, (t) => {
              const p = i ? [j / 10, 4 * t - 2] : [4 * t - 2, j / 10];
              return [...p, q(p)];
            }),
            purple,
            1,
            0.65,
          );
        }
    } else {
      // 沿射线解 r² q(e)=c，分开渐近线两侧。
      const rings = n === 2 ? [0] : samples(22, (t) => (t - 0.5) * PI);
      for (const level of n === 2 ? [-4, -2, -1, -0.5, 0.5, 1, 2, 4] : [-1, 1])
        for (const lat of rings) {
          let curve = [];
          for (let j = 0; j <= 720; j++) {
            const t = (j * PI) / 360,
              e = n === 2 ? [cos(t), sin(t)] : [cos(t) * cos(lat), sin(t) * cos(lat), sin(lat)],
              r = Math.sqrt(level / q(e));
            if (r < Math.min(span, n === 3 ? 5 : span)) curve.push(scale(e, r));
            else {
              stroke(curve, level > 0 ? purple : green, 1.4, 0.75);
              curve = [];
            }
          }
          stroke(curve, level > 0 ? purple : green, 1.4, 0.75);
        }
    }
    d.form.eig.forEach((e) => e.basis.forEach((v) => space([v], "λ " + fmt(e.x), purple)));
  }
  if (M) {
    if (!originalOnly && (L.image || focus === "image"))
      space(d.sp.image, "像 · 输出", orange, zero, focus === "image");
    if (!afterOnly && (L.kernel || focus === "kernel"))
      space(d.sp.kernel, "核 · 输入", purple, zero, focus === "kernel");
    if (!afterOnly)
      d.eig?.forEach((e, i) => {
        if (e.basis.length && (L.eigen || focus === "e" + i))
          space(e.basis, "λ " + fmt(e.x), green, zero, focus === "e" + i);
      });
  }
  if (d.system && !afterOnly) {
    d.rows.forEach((r, i) => {
      if (norm(r))
        space(
          d.constraints[i],
          "方程 " + (i + 1),
          [blue, orange, purple][i],
          scale(r, s.b[i] / dot(r, r)),
        );
    });
    if (d.system.ok) space(d.system.kernel, "解集", green, d.system.x, true);
  }
  function geometry(A, col, after) {
    const opacity = after ? alpha : 0.75;
    function shape(points, fill = 0) {
      stroke(
        points.map((v) => apply(A, v)),
        col,
        focus === "box" && after ? 3 : 1.6,
        opacity,
        !after,
        fill,
      );
    }
    if (L.round) {
      if (n === 2)
        shape(
          samples(100, (t) => [cos(2 * PI * t), sin(2 * PI * t)]),
          0.055,
        );
      else
        for (let i = 0; i < 12; i++) {
          const r = (i * PI) / 12;
          shape(
            samples(60, (t) => [cos(2 * PI * t) * cos(r), cos(2 * PI * t) * sin(r), sin(2 * PI * t)]),
          );
          shape(samples(60, (t) => [cos(2 * PI * t) * sin(r), sin(2 * PI * t) * sin(r), cos(r)]));
        }
    }
    if (L.box || focus === "box") {
      for (let i = 0; i < n; i++)
        for (let j = i + 1; j < n; j++)
          for (const p of n === 2 ? [zero] : [zero, E[3 - i - j]]) {
            shape([p, add(p, E[i]), add(add(p, E[i]), E[j]), add(p, E[j]), p], after ? 0.2 : 0.06);
          }
    }
    if (L.poly) shape([...V, V[0]], 0.1);
  }
  if (!afterOnly) geometry(E, blue, false);
  if (M && !originalOnly) geometry(M, orange, true);
  if (L.basis)
    T(C).forEach((v, i) => {
      if (M && !originalOnly) arrow(apply(M, v), "Mc" + (i + 1), orange, null, zero, true, alpha);
      if (!afterOnly) arrow(v, "c" + (i + 1), green, ["C", i]);
    });
  if (L.columns && !afterOnly) T(s.A).forEach((v, i) => arrow(v, "a" + (i + 1), purple, ["A", i]));
  if (L.sum && !afterOnly) {
    let p = zero;
    V.forEach((v, i) => {
      const next = add(p, v, s.coeff[i]);
      stroke([p, next], green, 2, 0.9, true);
      p = next;
    });
    arrow(p, "Σ " + vec(p), green);
  }
  if (d.proj && !afterOnly) {
    const { p, r } = d.proj;
    space(d.base, "投影子空间", green);
    if (L.complement) space(d.complement, "正交补", purple);
    arrow(p, "p", green);
    arrow(add(p, r), "r", purple, null, p, true, 1, focus === "r" ? 5 : 2);
  }
  if (d.gs && !afterOnly) {
    d.gs.basis.forEach((v, i) => arrow(v, "q" + (i + 1), green));
    const step = d.gs.steps.at(-1);
    if (step) arrow(add(step.p, step.r), "正交分量", purple, null, step.p, true);
  }
  if (d.points && !afterOnly) {
    stroke(d.points, purple, 1.6);
    d.points.forEach((p, i) => {
      point(p, purple, 3);
      if (i === d.points.length - 1) label(p, "k = " + i, purple);
    });
  }
  if (L.vectors || L.mapped)
    V.forEach((v, i) => {
      if (s.hidden[i]) return;
      if (M && L.mapped && !originalOnly)
        arrow(apply(M, v), "Mv" + (i + 1), orange, null, zero, true, alpha);
      if (L.vectors && !afterOnly)
        arrow(
          v,
          "v" + (i + 1) + (i === selected ? " " + vec(v) : ""),
          blue,
          ["V", i],
          zero,
          false,
          1,
          i === selected ? 3 : 1.8,
        );
    });
  return { handles, axes, u, three };
}
