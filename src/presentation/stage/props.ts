import {
  BufferAttribute, BufferGeometry, Color, ExtrudeGeometry, Group, Mesh, MeshStandardMaterial, Shape, ShapeGeometry, type Texture,
} from 'three';
import type { Kit } from './materials';

function shadowed(mesh: Mesh): Mesh {
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

export function roundedRect(w: number, h: number, r: number): Shape {
  const x = w / 2;
  const y = h / 2;
  return new Shape()
    .moveTo(-x + r, -y).lineTo(x - r, -y).absarc(x - r, -y + r, r, -Math.PI / 2, 0, false)
    .lineTo(x, y - r).absarc(x - r, y - r, r, 0, Math.PI / 2, false)
    .lineTo(-x + r, y).absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false)
    .lineTo(-x, -y + r).absarc(-x + r, -y + r, r, Math.PI, 1.5 * Math.PI, false);
}

/** A flat rounded picture, its texture stretched over the whole shape. */
export function pictureGeometry(w: number, h: number, r: number): BufferGeometry {
  const geometry = new ShapeGeometry(roundedRect(w, h, r), 10);
  const position = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getX(i) / w + 0.5, position.getY(i) / h + 0.5);
  return geometry;
}

/** A lit picture: takes the scene's light but never goes fully dark. */
export function pictureMaterial(texture: Texture, glow: number, rough = 0.5): MeshStandardMaterial {
  return new MeshStandardMaterial({ map: texture, emissiveMap: texture, emissive: '#fff', emissiveIntensity: glow, roughness: rough });
}

/**
 * A hexagonal pencil along +z with its tip at the origin. The sharpened cone cuts the hexagon, so
 * the paint ends in scallops.
 */
export function createPencil(kit: Kit): Group {
  const AROUND = 72;
  const R = 0.038;
  const LENGTH = 1.75;
  const LEAD = 0.042;
  const CONE = 0.24;
  const rings: number[] = [];
  for (let i = 0; i < 90; i++) rings.push((CONE * 1.15 * i) / 90);
  for (let i = 0; i < 12; i++) rings.push(CONE * 1.15 + ((LENGTH - CONE * 1.15) * i) / 11);
  const hexagon = (a: number) => Math.min(R * 0.985, (R * Math.cos(Math.PI / 6)) / Math.cos((a % (Math.PI / 3)) - Math.PI / 6));
  const cone = (z: number) => 0.0022 + ((R - 0.002) * z) / CONE;

  const position = new Float32Array(rings.length * AROUND * 3);
  rings.forEach((z, i) => {
    for (let k = 0; k < AROUND; k++) {
      const a = (2 * Math.PI * k) / AROUND;
      const r = Math.min(cone(z), hexagon(a));
      position.set([r * Math.cos(a), r * Math.sin(a), z], (i * AROUND + k) * 3);
    }
  });
  const parts: [number[], number[], number[]] = [[], [], []]; // lead, wood, paint
  for (let i = 0; i < rings.length - 1; i++) {
    for (let k = 0; k < AROUND; k++) {
      const k2 = (k + 1) % AROUND;
      const part = rings[i]! < LEAD ? 0 : cone(rings[i]!) < hexagon((2 * Math.PI * (k + 0.5)) / AROUND) ? 1 : 2;
      const [a, b, c, d] = [i * AROUND + k, i * AROUND + k2, (i + 1) * AROUND + k2, (i + 1) * AROUND + k];
      parts[part].push(a, b, c, a, c, d);
    }
  }
  const materials = [
    kit.plain(new Color().setRGB(0.035, 0.035, 0.038), { rough: 0.34, metal: 0.35 }),
    kit.plain(new Color().setRGB(0.62, 0.4, 0.22), { rough: 0.75 }),
    kit.plain(new Color().setRGB(0.012, 0.1, 0.11), { rough: 0.28, coat: 0.6 }),
  ];
  const group = new Group();
  parts.forEach((index, i) => {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(position, 3));
    geometry.setIndex(index);
    // Flat faces on the painted hexagon, smooth ones on the cone.
    const own = i === 2 ? geometry.toNonIndexed() : geometry;
    own.computeVertexNormals();
    group.add(shadowed(new Mesh(own, materials[i])));
  });
  return group;
}

/** A phone lying in the xy plane, screen up, `w` wide. */
export function createPhone(kit: Kit, texture: Texture, w: number): Group {
  const h = (w * 844) / 390;
  const group = new Group();
  const body = new ExtrudeGeometry(roundedRect(w + 0.03, h + 0.03, 0.075), {
    depth: 0.034, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.01, bevelSegments: 3, curveSegments: 10,
  });
  body.translate(0, 0, -0.017);
  group.add(shadowed(new Mesh(body, kit.plain(new Color().setRGB(0.012, 0.013, 0.016), { rough: 0.3, metal: 0.6 }))));
  const screen = new Mesh(pictureGeometry(w, h, 0.062), pictureMaterial(texture, 0.42));
  screen.position.z = 0.0262;
  screen.receiveShadow = true;
  group.add(screen);
  return group;
}

/** A project's card, `w` wide, facing +z. */
export function createCard(kit: Kit, texture: Texture, w: number): Group {
  const image = texture.image as { width: number; height: number };
  const h = (w * image.height) / image.width;
  const group = new Group();
  const board = new ExtrudeGeometry(roundedRect(w, h, 0.012), { depth: 0.022, bevelEnabled: false });
  board.translate(0, 0, -0.011);
  group.add(shadowed(new Mesh(board, kit.plain(new Color().setRGB(0.82, 0.77, 0.67), { rough: 0.8 }))));
  const face = new Mesh(pictureGeometry(w - 0.004, h - 0.004, 0.01), pictureMaterial(texture, 0.06, 0.6));
  face.position.z = 0.0125;
  face.receiveShadow = true;
  group.add(face);
  group.userData = { w, h, face: face.material };
  return group;
}

/** A thin piece cut out of coloured paper, standing in the xy plane. */
export function cutout(kit: Kit, points: readonly (readonly [number, number])[], color: Color): Mesh {
  const shape = new Shape();
  points.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  const geometry = new ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: false });
  const material = kit.plain(color, { rough: 0.85 });
  return shadowed(new Mesh(geometry, material));
}
