import {
  I,
  T,
  mul,
  apply,
  dot,
  norm,
  fmt,
  vec,
  det,
  spaces,
  system,
  spectrum,
  form,
  sym,
  project,
  gram,
  path,
  orbit,
  add,
} from "./math.mjs";
const matrix = (A) => A.map(vec).join(" ");
const basis = (A) => (A.length ? matrix(A) : "零空间 {0}");
export function observe(s) {
  const { A, B, C, V, n, L, mode, t, selected, focus } = s,
    v = V[selected],
    M = path(A, B, mode, t);
  const d = { M, focus },
    stats = [],
    notes = [];
  function item(text, key) {
    stats.push(
      key
        ? '<button data-key="' +
            key +
            '" class="' +
            (focus === key ? "active" : "") +
            '">' +
            text +
            "</button>"
        : "<span>" + text + "</span>",
    );
  }
  if (!M) notes.push("A 在当前精度下不可逆，已停用变换图形。");
  else {
    const sp = (d.sp = spaces(M)),
      D = det(M),
      r = sp.rank;
    item("det M ≈ " + fmt(D), "box");
    item("秩 " + r, "image");
    item("核维数 " + (n - r), "kernel");
    item("迹 " + fmt(M.reduce((x, row, i) => x + row[i], 0)));
    if (r < n) notes.push("像降至 " + r + " 维，核有 " + (n - r) + " 维。按数值秩判为不可逆。");
    else {
      const ortho = mul(T(M), M).every((row, i) => norm(add(row, I(n)[i], -1)) < 1e-9);
      notes.push(
        (n === 2 ? "面积" : "体积") +
          " × " +
          fmt(Math.abs(D)) +
          " · " +
          (D < 0 ? "反向" : "保向") +
          " · 可逆" +
          (ortho ? " · 正交" : ""),
      );
    }
    if (mode !== "A" || t < 1) notes.push("M ≈ " + matrix(M));
    if (L.vectors && L.mapped) notes.push("Mv" + (selected + 1) + " ≈ " + vec(apply(M, v)));
    if (L.kernel || focus === "kernel") notes.push("核基 " + basis(sp.kernel));
    if (L.image || focus === "image") notes.push("像基 " + basis(sp.image));
    if (L.eigen) {
      d.eig = spectrum(M);
      d.eig.forEach(({ x, y, basis, count }, i) => {
        item(
          "λ ≈ " +
            fmt(x) +
            (y ? (y > 0 ? " + " : " − ") + fmt(Math.abs(y)) + "i" : "") +
            (count > 1 ? "（" + count + " 重）" : "") +
            (!y ? " · " + basis.length + " 维" : ""),
          basis.length ? "e" + i : null,
        );
        if (!y && basis.length < count) notes.push("实特征空间维数小于代数重数。");
      });
      if (d.eig.some((e) => e.y)) notes.push("非实特征值没有实特征方向。");
    }
  }
  if (L.basis) {
    const inv = spaces(C).inv;
    if (!inv) notes.push("C 的列相关，不能作为基。");
    else {
      notes.push("换基仅改变坐标，向量位置不变。<br>[v" + (selected + 1) + "]C ≈ " + vec(apply(inv, v)));
      if (M) notes.push("C⁻¹MC ≈ " + matrix(mul(mul(inv, M), C)));
    }
  }
  if (L.system) {
    const R = (d.rows = s.link ? M : s.R);
    if (R) {
      const sol = (d.system = system(R, s.b));
      d.constraints = R.map(
        (r) =>
          spaces([
            r,
            ...I(n)
              .slice(1)
              .map((row) => row.map(() => 0)),
          ]).kernel,
      );
      notes.push(
        "系数秩 " +
          sol.rank +
          " · 增广秩 " +
          sol.aug +
          "<br>" +
          (!sol.ok
            ? "无解"
            : (sol.rank === n ? "唯一解" : "无穷多解 · " + sol.kernel.length + " 维") +
              " x₀ ≈ " +
              vec(sol.x)) +
          "<br>齐次解基 " +
          basis(sol.kernel),
      );
    }
  }
  if (L.projection || focus === "r") {
    const target =
      s.target === "plane" ? T(C).slice(0, 2) : s.target === "image" ? d.sp?.image : [V[+s.target]];
    if (target) {
      d.base = gram(target).basis;
      d.complement = spaces([
        ...d.base,
        ...I(n)
          .slice(d.base.length)
          .map((row) => row.map(() => 0)),
      ]).kernel;
      const p = (d.proj = project(v, d.base));
      item("残差 ‖r‖ ≈ " + fmt(norm(p.r)), "r");
      notes.push("投影 " + vec(p.p) + " · 正交基坐标 " + vec(p.coords));
      if (norm(v) && d.base.length) {
        const ratio = d.base.length === 1 ? dot(v, d.base[0]) / norm(v) : norm(p.p) / norm(v);
        notes.push(
          (d.base.length === 1 ? "与方向" : "与子空间") +
            "夹角 ≈ " +
            fmt((Math.acos(Math.min(1, Math.max(-1, ratio))) * 180) / Math.PI) +
            "°",
        );
      }
    }
  }
  if (L.gs) {
    const k = mode === "gs" ? Math.round(t * V.length) : V.length;
    d.gs = gram(V.slice(0, k));
    notes.push(
      "Gram–Schmidt · " +
        k +
        " 步，得到 " +
        d.gs.basis.length +
        " 个单位向量。" +
        (k > d.gs.basis.length ? "已跳过相关向量。" : ""),
    );
  }
  if (L.form) {
    d.Q = s.derive ? M && sym(M) : s.Q;
    if (d.Q) {
      d.form = form(d.Q);
      notes.push(
        (s.derive ? "Q = (M + Mᵀ)/2，反对称部分对二次型贡献为零。<br>" : "") +
          d.form.type +
          " · 主轴特征值 " +
          d.form.eig.flatMap((e) => Array(e.count).fill(fmt(e.x))).join("，") +
          "<br>vᵀQv ≈ " +
          fmt(dot(v, apply(d.Q, v))),
      );
      if (n === 3) notes.push("等值面 q = ±1，紫正绿负。");
      if (n === 2 && !L.surface) notes.push("等值线 |q| = 0.5、1、2、4，紫正绿负。");
    }
  }
  if (L.trail && M) {
    const k = mode === "iter" ? Math.round(t * s.steps) : s.steps;
    d.points = orbit(M, v, k);
    notes.push(
      "M^" +
        (d.points.length - 1) +
        "v ≈ " +
        vec(d.points.at(-1)) +
        (d.points.length <= k ? " · 后续超出显示范围，已截断。" : ""),
    );
  }
  return { ...d, stats: stats.join(""), notes: notes.join("<br>") };
}
