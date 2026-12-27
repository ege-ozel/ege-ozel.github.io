import { BackSide, BoxGeometry, BufferAttribute, BufferGeometry, Color, FrontSide, Group, Mesh, type Texture } from 'three';
import { COLS, columnX, PAGE_H, PAGE_W, pageGrid, pageHeight, ROWS, turnPage } from './leaf';
import type { Kit, PaperMaterial } from './materials';

export type Spread = 'sketch' | 'grocery' | 'trackmesh' | 'chronobeat' | 'name';
/** What is printed on the left and right page of each spread; null is blank paper. */
export type Prints = Record<Spread, { left: Texture | null; right: Texture | null }>;

export interface Book {
  group: Group;
  /** The right-hand page's shape, for things printed on it by a scene. */
  page: BufferGeometry;
  /** Shows one spread turning into another, 0 to 1. The sketch and Grocery share a spread, so there the text fades in instead. */
  show(from: Spread, to: Spread, progress: number): void;
}

function sheet(positions: Float32Array, side: 'right' | 'left'): BufferGeometry {
  const geometry = new BufferGeometry();
  const uv = new Float32Array((COLS + 1) * (ROWS + 1) * 2);
  const index: number[] = [];
  for (let row = 0, i = 0; row <= ROWS; row++) {
    for (let col = 0; col <= COLS; col++, i += 2) {
      const u = columnX(col) / PAGE_W;
      uv[i] = side === 'right' ? u : 1 - u;
      uv[i + 1] = row / ROWS;
      if (row < ROWS && col < COLS) {
        const a = row * (COLS + 1) + col;
        const b = a + COLS + 1;
        index.push(a, a + 1, b + 1, a, b + 1, b);
      }
    }
  }
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** The stack of pages under one side: its three cut edges. */
function block(sign: 1 | -1): BufferGeometry {
  const positions: number[] = [];
  const index: number[] = [];
  const uv: number[] = [];
  for (const y of [-PAGE_H / 2, PAGE_H / 2]) {
    const base = positions.length / 3;
    for (let c = 0; c <= COLS; c++) {
      const x = columnX(c);
      positions.push(sign * x, y, pageHeight(x) - 0.002, sign * x, y, 0.03);
      uv.push(x, pageHeight(x) * 9, x, 0.27);
      if (c < COLS) index.push(base + 2 * c, base + 2 * c + 1, base + 2 * c + 3, base + 2 * c, base + 2 * c + 3, base + 2 * c + 2);
    }
  }
  const base = positions.length / 3;
  for (const y of [-PAGE_H / 2, PAGE_H / 2]) {
    positions.push(sign * PAGE_W, y, pageHeight(PAGE_W) - 0.002, sign * PAGE_W, y, 0.03);
    uv.push(y, pageHeight(PAGE_W) * 9, y, 0.27);
  }
  index.push(base, base + 1, base + 3, base, base + 3, base + 2);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

export function createBook(kit: Kit, prints: Prints): Book {
  const group = new Group();
  const add = (geometry: BufferGeometry, material: ConstructorParameters<typeof Mesh>[1]) => {
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };

  const right = kit.paper();
  const left = kit.paper();
  const page = sheet(pageGrid(), 'right');
  add(page, right);
  const mirrored = pageGrid();
  for (let i = 0; i < mirrored.length; i += 3) mirrored[i]! *= -1;
  left.side = BackSide; // mirrored, so its triangles run the other way
  add(sheet(mirrored, 'left'), left);

  const cut = kit.plain(new Color().setRGB(0.6, 0.53, 0.42), { rough: 0.9 });
  cut.bumpMap = kit.paperGrain;
  cut.bumpScale = 1.5;
  cut.side = 2;
  add(block(1), cut);
  add(block(-1), cut);
  const cover = add(new BoxGeometry(2 * PAGE_W + 0.14, PAGE_H + 0.12, 0.03), kit.plain(new Color().setRGB(0.018, 0.045, 0.055), { rough: 0.8 }));
  cover.position.z = 0.016;

  // The page in the air: one shape, printed on both sides.
  const air = sheet(pageGrid(), 'right');
  const airBack = air.clone();
  airBack.setAttribute('position', air.getAttribute('position'));
  airBack.setAttribute('normal', air.getAttribute('normal'));
  const uv = airBack.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
  const front = kit.paper();
  const back = kit.paper();
  front.side = FrontSide;
  back.side = BackSide;
  // Shadows come from both faces of a single sheet.
  front.shadowSide = back.shadowSide = 2;
  const leaf = [add(air, front), add(airBack, back)];

  const print = (material: PaperMaterial, texture: Texture | null, amount = 1) => {
    material.userData.ink.value = texture ?? material.userData.ink.value;
    material.userData.print.value = texture ? amount : 0;
  };

  let shape = -1;
  return {
    group,
    page,
    show(from, to, progress) {
      const a = prints[from];
      const b = prints[to];
      const sameSpread = from === to || (from === 'sketch' && to === 'grocery');
      const turning = !sameSpread && progress > 0 && progress < 1;
      for (const mesh of leaf) mesh.visible = turning;
      if (sameSpread) {
        print(left, b.left, from === to ? 1 : progress);
        print(right, b.right);
        return;
      }
      print(left, progress < 1 ? a.left : b.left);
      print(right, progress > 0 ? b.right : a.right);
      if (!turning) return;
      print(front, a.right);
      print(back, b.left);
      if (shape === progress) return;
      shape = progress;
      const position = air.getAttribute('position') as BufferAttribute;
      turnPage(position.array as Float32Array, progress);
      // Just above the page it leaves and the page it lands on.
      for (let i = 2; i < position.array.length; i += 3) position.array[i]! += 0.004;
      position.needsUpdate = true;
      air.computeVertexNormals();
      air.getAttribute('normal').needsUpdate = true;
      air.computeBoundingSphere();
      airBack.boundingSphere = air.boundingSphere;
    },
  };
}

