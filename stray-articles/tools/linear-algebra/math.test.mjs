import test from "node:test";
import assert from "node:assert/strict";
import {
  I,
  spaces,
  system,
  spectrum,
  form,
  project,
  gram,
  path,
  orbit,
  apply,
  norm,
  add,
  det,
  mul,
} from "./math.mjs";
const near = (a, b) => assert.ok(norm(add(a, b, -1)) < 1e-8);
const A = [
    [1, 1],
    [0, 1],
  ],
  B = [
    [0, -1],
    [1, 0],
  ],
  P = [
    [0.5, 0.5],
    [0.5, 0.5],
  ];
test("恒等与零矩阵", () => {
  for (const n of [2, 3]) {
    const Z = I(n).map((r) => r.map(() => 0));
    assert.equal(spaces(Z).kernel.length, n);
    assert.equal(spectrum(Z)[0].basis.length, n);
    assert.equal(spectrum(I(n))[0].basis.length, n);
    assert.equal(system(Z, Z[0]).ok, true);
  }
});
test("奇异、近奇异与无效基", () => {
  assert.equal(spaces(P).inv, null);
  assert.equal(path(P, B, "inv", 1), null);
  assert.equal(
    spaces([
      [1, 0],
      [0, 1e-12],
    ]).rank,
    1,
  );
  assert.equal(
    spaces([
      [1, 0],
      [0, 1e-7],
    ]).rank,
    2,
  );
  near(apply(P, spaces(P).kernel[0]), [0, 0]);
  near(apply(spaces(A).inv, apply(A, [1, 3])), [1, 3]);
});
test("旋转、反射与复谱", () => {
  assert.equal(det(B), 1);
  assert.equal(
    det([
      [1, 0],
      [0, -1],
    ]),
    -1,
  );
  assert.deepEqual(
    spectrum(B).map((e) => e.basis.length),
    [0, 0],
  );
  assert.equal(
    spectrum([
      [0, -1, 0],
      [1, 0, 0],
      [0, 0, 2],
    ]).filter((e) => e.basis.length).length,
    1,
  );
});
test("缺陷矩阵", () => {
  const [e] = spectrum(A);
  assert.equal(e.count, 2);
  assert.equal(e.basis.length, 1);
  assert.equal(
    spectrum([
      [1, 1, 0],
      [0, 1, 1],
      [0, 0, 1],
    ])[0].basis.length,
    1,
  );
});
test("投影与相关向量", () => {
  const { basis } = gram([
    [1, 1],
    [2, 2],
    [0, 0],
  ]);
  assert.equal(basis.length, 1);
  near(project([1, 0], basis).p, apply(P, [1, 0]));
  near(project([1, 0], basis).r, [0.5, -0.5]);
});
test("解集与增广秩", () => {
  assert.equal(system(P, [1, 2]).aug, 2);
  assert.equal(system(P, [1, 2]).ok, false);
  assert.equal(system(P, [1, 1]).ok, true);
  near(system(A, [3, 2]).x, [1, 2]);
});
test("二次型分类", () => {
  assert.equal(form(P).type, "半正定");
  assert.equal(
    form([
      [0, 1],
      [1, 0],
    ]).type,
    "不定",
  );
  assert.equal(
    form([
      [0, 0],
      [0, 0],
    ]).type,
    "零型",
  );
  assert.equal(form(I(3)).type, "正定");
});
test("复合次序、插值和迭代截断", () => {
  assert.deepEqual(path(A, B, "AB", 0.5), B);
  assert.deepEqual(path(A, B, "AB", 1), mul(A, B));
  assert.notDeepEqual(path(A, B, "AB", 1), path(A, B, "BA", 1));
  assert.deepEqual(path(A, B, "A", 0), I(2));
  assert.ok(
    orbit(
      [
        [100, 0],
        [0, 100],
      ],
      [1, 2],
      100,
    ).length < 10,
  );
});
import { observe } from "./observe.mjs";
import { presets } from "./presets.mjs";
test("三维平面交线与矛盾方程", () => {
  const R = [
    [1, 0, 0],
    [0, 1, 0],
    [1, 1, 0],
  ];
  const result = system(R, [1, 2, 3]);
  assert.equal(result.kernel.length, 1);
  near(result.x, [1, 2, 0]);
  assert.equal(system(R, [1, 2, 4]).ok, false);
});
test("任意预设的中间帧都满足核、像与特征空间约束", () => {
  for (const { A, B = I(A.length) } of presets)
    for (const mode of ["A", "AB", "BA", "inv"])
      for (const t of [0, 0.25, 0.5, 0.75, 1]) {
        const n = A.length,
          V = I(n);
        const d = observe({
          A,
          B,
          C: I(n),
          V,
          n,
          L: { eigen: true, system: true },
          mode,
          t,
          selected: 0,
          link: true,
          b: V[0],
        });
        if (!d.M) continue;
        assert.equal(d.sp.image.length + d.sp.kernel.length, n);
        assert.equal(d.system.rank, d.sp.rank);
        for (const v of d.sp.kernel)
          near(
            apply(d.M, v),
            V[0].map(() => 0),
          );
        for (const e of d.eig)
          for (const v of e.basis)
            near(
              apply(d.M, v),
              v.map((x) => x * e.x),
            );
      }
});
test("换基不移动原向量，三维正交化跳过相关列", () => {
  const C = [
      [1, 1],
      [1, -1],
    ],
    v = [1.5, 2];
  near(apply(C, apply(spaces(C).inv, v)), v);
  const { basis } = gram([
    [1, 2, 0],
    [2, 4, 0],
    [0, 1, 1],
    [1, 0, 0],
    [1, 2, 3],
  ]);
  assert.equal(basis.length, 3);
  basis.forEach((q, i) => near(apply(basis, q), I(3)[i]));
});
