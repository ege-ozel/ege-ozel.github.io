import { Color, ExtrudeGeometry, Group, Mesh, MeshStandardMaterial, type Object3D, Path, RingGeometry, Shape } from 'three';
import type { Kit } from './materials';

/**
 * Still pictures arranged for posts and link previews, drawn by scripts/presentation-capture.mjs.
 * `products` stands the three products on one book; `name` puts them behind the name.
 */
export type PosterName = 'products' | 'name';

/** Where each product's group goes. The scenes build it at its place in the story. */
interface Placement {
  at: [number, number, number];
  scale: number;
}
export const posters: Record<
  PosterName,
  { grocery: Placement; trackmesh: Placement; chronobeat: Placement; camera: { position: [number, number, number]; target: [number, number, number]; lens: number } }
> = {
  products: {
    grocery: { at: [-1.98, -0.05, 0], scale: 1 },
    trackmesh: { at: [0.02, 1.5, 0.78], scale: 0.6 },
    chronobeat: { at: [0.28, -0.05, 0], scale: 1 },
    camera: { position: [0, -5.7, 2.9], target: [0, 0.35, 0.98], lens: 41 },
  },
  name: {
    grocery: { at: [-1.85, 1.75, -0.05], scale: 1 },
    trackmesh: { at: [0, 2.3, 1.45], scale: 0.62 },
    chronobeat: { at: [0.24, 1.55, -0.05], scale: 1 },
    camera: { position: [0, -5.6, 3.9], target: [0, 0.75, 0.86], lens: 50 },
  },
};

/** Big paper discs behind everything, one inside the other. */
export function createBackdrop(kit: Kit): Group {
  const group = new Group();
  const disc = (x: number, y: number, z: number, radius: number, hole: number, color: [number, number, number], glow: number) => {
    const shape = new Shape().absarc(0, 0, radius, 0, Math.PI * 2, false);
    if (hole) shape.holes.push(new Path().absarc(0, 0, hole, 0, Math.PI * 2, true));
    const material: MeshStandardMaterial = kit.plain(new Color().setRGB(...color), { rough: 0.8 });
    material.emissive.setRGB(...color);
    material.emissiveIntensity = glow;
    const mesh = new Mesh(new ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 96 }), material);
    mesh.position.set(x, y, z);
    mesh.rotation.x = Math.PI / 2;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  };
  // A teal disc behind, gold rings in front of it, and a thin line of light across them.
  disc(1.9, 4.6, 1.5, 2.5, 0, [0.015, 0.13, 0.12], 0.14);
  disc(-1.7, 4.2, 1.9, 2.15, 1.45, [0.55, 0.23, 0.015], 0.14);
  disc(-1.7, 4.3, 1.9, 1.4, 0.78, [0.02, 0.2, 0.18], 0.16);
  disc(-1.7, 4.4, 1.9, 0.74, 0, [0.75, 0.55, 0.32], 0.12);
  disc(2.5, 4.1, 2.1, 1.25, 0.72, [0.55, 0.23, 0.015], 0.14);
  disc(2.5, 4.2, 2.1, 0.68, 0, [0.03, 0.26, 0.23], 0.16);
  const line = new Color().setRGB(0.2, 0.8, 0.72);
  const light: MeshStandardMaterial = kit.plain(line, { rough: 0.4 });
  light.emissive.copy(line);
  light.emissiveIntensity = 1.2;
  const arc = new Mesh(new RingGeometry(2.95, 2.99, 160), light);
  arc.position.set(0.7, 3.95, 0.9);
  arc.rotation.x = Math.PI / 2;
  light.side = 2;
  group.add(arc);
  return group;
}

export function arrange(group: Object3D, { at, scale }: Placement): void {
  group.position.set(...at);
  group.scale.setScalar(scale);
}
