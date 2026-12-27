import { Color, Group, type Texture } from 'three';
import { PAGE_PX, PHONE_PX } from '../../layout';
import { ramp } from '../../timeline';
import { PAGE_W, pageHeight } from '../leaf';
import type { Kit } from '../materials';
import type { SceneModule } from '../module';
import { createPhone, cutout } from '../props';

const RAD = Math.PI / 180;
const Z = pageHeight(0.9);
const W = 0.7;
interface Slot { x: number; y: number; z: number; tilt: number; turn: number; scale: number }
const middle: Slot = { x: 0.92, y: 0.02, z: Z + 0.78, tilt: 74, turn: -7, scale: 1 };
const left: Slot = { x: 0.36, y: 0.36, z: Z + 0.64, tilt: 76, turn: 13, scale: 0.77 };
const right: Slot = { x: 1.47, y: 0.36, z: Z + 0.64, tilt: 76, turn: -25, scale: 0.77 };
/** Where the main phone comes from: the printed screen, flat on the page. */
const printed: Slot = {
  x: ((PHONE_PX.x + PHONE_PX.w / 2) / PAGE_PX.w) * PAGE_W, y: 0, z: Z + 0.012, tilt: 0, turn: 0, scale: ((PHONE_PX.w / PAGE_PX.w) * PAGE_W) / W,
};

const blend = (slots: readonly [Slot, number][]): Slot => {
  const sum = (key: keyof Slot) => slots.reduce((total, [slot, weight]) => total + slot[key] * weight, 0);
  return { x: sum('x'), y: sum('y'), z: sum('z'), tilt: sum('tilt'), turn: sum('turn'), scale: sum('scale') };
};

type Points = [number, number][];
const circle = (r: number, sx = 1, sy = 1, dent = 0, taper = 0): Points =>
  Array.from({ length: 60 }, (_, i) => {
    const a = (2 * Math.PI * i) / 60;
    return [r * sx * Math.cos(a) * (1 - taper * Math.sin(a)), r * sy * Math.sin(a) - dent * Math.exp(-(((a - Math.PI / 2) * 3.2) ** 2))];
  });
const star = (r: number, n: number): Points =>
  Array.from({ length: 2 * n }, (_, i) => {
    const a = (Math.PI * i) / n + Math.PI / 2;
    const d = i % 2 ? r * 0.3 : r;
    return [d * Math.cos(a), d * Math.sin(a)];
  });

/** The phone rises from the page it was drawn on; two more screens and paper groceries open around it. */
export function createGrocery(kit: Kit, screens: readonly [Texture, Texture, Texture]): SceneModule {
  const group = new Group();
  const phones = screens.map((texture) => createPhone(kit, texture, W));
  for (const phone of phones) phone.rotation.order = 'ZYX';
  group.add(...phones);

  const rgb = (r: number, g: number, b: number) => new Color().setRGB(r, g, b);
  const red = rgb(0.95, 0.1, 0.05);
  const lime = rgb(0.28, 0.6, 0.12);
  const stem = rgb(0.55, 0.72, 0.26);
  const egg = rgb(1, 0.88, 0.72);
  const piece = (points: Points, color: Color, x = 0, y = 0, z = 0) => {
    const mesh = cutout(kit, points, color);
    mesh.position.set(x, y, z);
    return mesh;
  };
  const foods: { root: Group; x: number }[] = (
    [
      [0.36, -0.52, [piece(circle(0.135, 1.08, 0.94, 0.012), red, 0, 0.125), piece(star(0.085, 5), lime, 0, 0.235, 0.013)]],
      [0.72, -0.74, [
        piece([[-0.035, 0], [0.035, 0], [0.05, 0.13], [-0.05, 0.13]], stem),
        ...([[-0.085, 0.15, 0.07], [0.085, 0.15, 0.07], [-0.045, 0.22, 0.07], [0.05, 0.22, 0.068], [0, 0.17, 0.08]] as const).map(([x, y, r], k) =>
          piece(circle(r), lime, x, y, 0.013 + 0.006 * k),
        ),
      ]],
      [1.1, -0.7, [
        piece(circle(0.13, 1, 0.98, 0.035, -0.08), red, 0, 0.125),
        piece([[-0.008, 0], [0.008, 0], [0.018, 0.075], [0.002, 0.075]], stem, 0, 0.21, 0.013),
        piece([[0, 0], [0.05, 0.005], [0.095, 0.05], [0.04, 0.045]], lime, 0.012, 0.245, 0.02),
      ]],
      [1.43, -0.5, [piece(circle(0.105, 0.86, 1.16, 0, 0.14), egg, 0, 0.12)]],
    ] as const
  ).map(([x, y, parts]) => {
    const root = new Group();
    root.add(...parts);
    root.position.set(x, y, pageHeight(x) + 0.004);
    root.rotation.order = 'ZYX';
    group.add(root);
    return { root, x };
  });

  return {
    group,
    update({ t, fronts }) {
      const away = ramp(t, 23, 24);
      group.visible = t > 13.9 && away < 1;
      if (!group.visible) return;
      const rise = ramp(t, 14.3, 16.4);
      const open = ramp(t, 16, 17.3);
      const [list, plan, suggestions] = fronts;
      const places = [
        blend([[middle, list], [left, plan], [right, suggestions]]),
        blend([[left, 1 - plan], [middle, plan]]),
        blend([[right, 1 - suggestions], [middle, suggestions]]),
      ];
      phones.forEach((phone, i) => {
        const place = i === 0 ? blend([[printed, 1 - rise], [places[0]!, rise]]) : blend([[{ ...middle, y: 0.2, scale: 0.5 }, 1 - open], [places[i]!, open]]);
        // Screens that change places pass in front of each other, not through each other.
        const passing = 4 * fronts[i]! * (1 - fronts[i]!);
        phone.visible = i === 0 || open > 0.01;
        // The lower edge stays above the paper while the phone stands up.
        const foot = Z + 0.03 + (W * 0.5 * 844 * place.scale * Math.sin(place.tilt * RAD)) / 390;
        const z = i === 0 ? Math.max(place.z, foot) : place.z;
        phone.position.set(place.x, place.y - 0.35 * passing * (fronts[i]! > 0.5 ? 1 : -0.4), z - (z - Z) * away);
        phone.rotation.set(place.tilt * (1 - away) * RAD, 0, place.turn * RAD);
        phone.scale.setScalar(Math.max(0.001, place.scale * (1 - away)));
      });
      foods.forEach(({ root, x }, i) => {
        const up = ramp(t, 16.4 + i * 0.2, 17.2 + i * 0.2) * (1 - away);
        // A small spring as each one stands up.
        const settle = Math.sin(Math.max(0, t - 17.2 - i * 0.2) * 14) * Math.exp(-Math.max(0, t - 17.2 - i * 0.2) * 5) * 7;
        root.visible = up > 0.001;
        root.rotation.set((72 * up + settle * (up === 1 ? 1 : 0)) * RAD, 0, (8 - 14 * x) * RAD);
        root.scale.setScalar(0.3 + 0.7 * up);
      });
    },
  };
}
