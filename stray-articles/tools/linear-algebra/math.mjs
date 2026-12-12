import { Matrix, SVD, EVD, determinant } from "./numeric.mjs";
export const I = (n) => Matrix.eye(n).to2DArray(),
  T = (A) => A[0].map((_, j) => A.map((r) => r[j]));
export const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0),
  norm = (a) => Math.hypot(...a);
export const scale = (v, t) => v.map((x) => x * t),
  add = (a, b, t = 1) => a.map((x, i) => x + t * b[i]);
export const apply = (A, v) => A.map((r) => dot(r, v)),
  mul = (A, B) => T(T(B).map((v) => apply(A, v)));
export const shift = (A, t) => A.map((r, i) => add(r, I(A.length)[i], -t));
export const det = (A) => determinant(new Matrix(A));
export const sym = (A) => A.map((r, i) => scale(add(r, T(A)[i]), 0.5));
export const fmt = (x) => (!Number.isFinite(x) ? "—" : x === 0 ? "0" : String(+x.toPrecision(5)));
export const vec = (v) => "(" + v.map(fmt).join(", ") + ")";
// 对方阵按奇异值截断。左右奇异向量分别给出像与核所需的正交基。
export function spaces(A, tol) {
  const d = new SVD(new Matrix(A)),
    u = T(d.leftSingularVectors.to2DArray()),
    v = T(d.rightSingularVectors.to2DArray());
  const eps = tol ?? 1e-10 * (d.diagonal[0] || 1);
  const rank = d.diagonal.filter((x) => x > eps).length;
  const image = u.slice(0, rank),
    kernel = v.slice(rank);
  const solve = (b) =>
    image.reduce(
      (x, q, i) => add(x, v[i], dot(q, b) / d.diagonal[i]),
      b.map(() => 0),
    );
  return { rank, image, kernel, solve, inv: rank === A.length ? T(I(rank).map(solve)) : null, eps };
}
export function system(A, b) {
  const s = spaces(A),
    x = s.solve(b);
  const ok =
    norm(add(apply(A, x), b, -1)) <= 1e-9 * norm(b) + Number.EPSILON * 16 * norm(A.flat()) * norm(x);
  return { ...s, x, ok, aug: s.rank + (ok ? 0 : 1) };
}
export function spectrum(A) {
  const d = new EVD(new Matrix(A)),
    values = [];
  const eps = Math.max(...A.flat().map(Math.abs)) * 1e-9 || 1e-12;
  d.realEigenvalues.forEach((x, i) => {
    const y = d.imaginaryEigenvalues[i];
    let e = values.find(
      (e) => Math.abs(e.x - x) <= eps && Math.abs(e.y - y) <= eps && Math.sign(e.y) === Math.sign(y),
    );
    if (e) e.count++;
    else values.push({ x, y, count: 1, basis: y ? [] : spaces(shift(A, x), eps).kernel });
  });
  return values;
}
export function form(A) {
  const eig = spectrum(A),
    tol = Math.max(...eig.map((e) => Math.abs(e.x))) * 1e-10;
  const p = eig.some((e) => e.x > tol),
    m = eig.some((e) => e.x < -tol),
    z = eig.some((e) => Math.abs(e.x) <= tol);
  return { eig, type: p && m ? "不定" : !p && !m ? "零型" : (z ? "半" : "") + (p ? "正定" : "负定") };
}
export function project(v, basis) {
  const coords = apply(basis, v),
    p = basis.reduce((x, q, i) => add(x, q, coords[i]), scale(v, 0));
  return { coords, p, r: add(v, p, -1) };
}
export function gram(vectors) {
  const basis = [],
    steps = [];
  for (const v of vectors) {
    const step = project(v, basis);
    // 再投影一次，减小近相关输入的舍入误差。
    step.r = project(step.r, basis).r;
    step.p = add(v, step.r, -1);
    steps.push(step);
    if (basis.length < v.length && norm(step.r) > 1e-10 * norm(v))
      basis.push(scale(step.r, 1 / norm(step.r)));
  }
  return { basis, steps };
}
export function path(A, B, mode, t) {
  const mix = (M, u) => M.map((r, i) => add(scale(I(M.length)[i], 1 - u), r, u));
  if (mode === "inv") {
    const inv = spaces(A).inv;
    return inv && mix(inv, t);
  }
  if (mode === "AB" || mode === "BA") {
    const [first, last] = mode === "AB" ? [B, A] : [A, B];
    return t <= 0.5 ? mix(first, 2 * t) : mul(mix(last, 2 * t - 1), first);
  }
  return mode === "A" ? mix(A, t) : A;
}
export function orbit(A, v, k) {
  const pts = [v];
  while (pts.length <= k) {
    const x = apply(A, pts.at(-1));
    if (!(norm(x) <= 1e6)) break;
    pts.push(x);
  }
  return pts;
}
