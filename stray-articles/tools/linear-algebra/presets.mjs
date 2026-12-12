import { I } from "./math.mjs";
const shear = [
    [1, 1],
    [0, 1],
  ],
  rotation = [
    [0, -1],
    [1, 0],
  ],
  diag = [
    [2, 1],
    [1, 2],
  ];
const standard = "warp vectors mapped",
  single = [[1.4, 1]];
export const presets = [
  { name: "剪切", A: shear, V: single, layers: standard + " round box" },
  { name: "旋转", A: rotation, V: single, layers: standard + " box" },
  {
    name: "反射",
    A: [
      [0, 1],
      [1, 0],
    ],
    V: [[1.8, 0.5]],
    layers: standard + " eigen",
  },
  {
    name: "非均匀缩放",
    A: [
      [2, 0],
      [0, 0.5],
    ],
    V: single,
    layers: standard + " round",
  },
  {
    name: "正交投影",
    A: [
      [0.5, 0.5],
      [0.5, 0.5],
    ],
    V: [
      [2, 0.4],
      [1, 1],
    ],
    layers: "vectors projection complement",
    edit: "projection",
    target: "image",
  },
  {
    name: "奇异变换",
    A: [
      [1, 2],
      [0, 0],
    ],
    V: single,
    layers: standard + " image kernel",
  },
  {
    name: "三维降维",
    A: [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 0],
    ],
    V: [[1, 1, 2]],
    layers: "vectors mapped box kernel image",
  },
  {
    name: "线性相关",
    A: I(2),
    V: [
      [2, 1],
      [-1, -0.5],
    ],
    layers: "vectors sum",
    edit: "V",
  },
  {
    name: "换基",
    A: shear,
    C: [
      [1, -0.5],
      [0.5, 1],
    ],
    V: single,
    layers: "vectors basis",
    edit: "C",
  },
  {
    name: "对角化",
    A: diag,
    C: [
      [1, 1],
      [1, -1],
    ],
    V: [[0.7, 0.2]],
    layers: "vectors mapped eigen basis",
    edit: "C",
  },
  { name: "缺陷矩阵", A: shear, V: single, layers: standard + " eigen" },
  { name: "复特征值", A: rotation, V: single, layers: "vectors mapped eigen trail", edit: "steps" },
  {
    name: "方程交点",
    A: [
      [1, 1],
      [1, -1],
    ],
    b: [2, 1],
    layers: "system",
    edit: "system",
  },
  {
    name: "Gram–Schmidt 正交化",
    A: I(3),
    V: [
      [2, 1, 0],
      [1, 2, 1],
      [0, 1, 2],
    ],
    layers: "vectors gs",
    mode: "gs",
    edit: "V",
  },
  {
    name: "二次型",
    A: I(2),
    Q: [
      [1, 0.5],
      [0.5, -1],
    ],
    layers: "form",
    edit: "Q",
  },
  {
    name: "矩阵迭代",
    A: [
      [0.72, -0.48],
      [0.48, 0.72],
    ],
    V: [[2.6, 0]],
    layers: "vectors trail",
    mode: "iter",
    edit: "steps",
  },
  {
    name: "复合 · AB 与 BA",
    A: shear,
    B: rotation,
    V: single,
    layers: standard + " box",
    mode: "AB",
    edit: "B",
  },
];
