import { Group, type MeshStandardMaterial, type Texture, Vector3 } from 'three';
import type { Locale } from '../../../types';
import { copy } from '../../copy';
import { CARDS, NAME_LINKS_PX, PAGE_PX } from '../../layout';
import { projects } from '../../../data/projects';
import { profile } from '../../../data/profile';
import { pagePath } from '../../../pages';
import { CLICK_AT, ramp } from '../../timeline';
import type { Hotspot } from '../../view';
import type { Kit } from '../materials';
import type { Project, SceneModule } from '../module';
import { onPage } from '../poses';
import { createCard } from '../props';

const RAD = Math.PI / 180;
interface Spot { x: number; y: number; z: number; rx: number; ry: number; rz: number; w: number }

/** These three jump out as the cursor presses, before the page turns. */
const early: Record<string, Spot> = {
  wsm: { x: 1.6, y: 0.3, z: 0.42, rx: 20, ry: -16, rz: -12, w: 0.78 },
  'trackmesh-film': { x: 1.52, y: -0.82, z: 0.34, rx: -20, ry: -16, rz: 10, w: 0.74 },
  desktuk: { x: 0.62, y: 1.2, z: 0.5, rx: 30, ry: 0, rz: 5, w: 0.74 },
};

/** On an upright screen: two columns, six cards above the book and five below it. */
const columns: readonly [number, number][] = [
  [-0.86, 3.32], [0.86, 3.32], [-0.86, 2.42], [0.86, 2.42], [-0.86, 1.52], [0.86, 1.52],
  [-0.86, -1.54], [0.86, -1.54], [-0.86, -2.42], [0.86, -2.42], [0, -3.22],
];
// The tall Grocery card goes last, where it has a row to itself.
const uprightOrder = [...CARDS].sort((a, b) => Number(a.id === 'grocery') - Number(b.id === 'grocery'));

/** The projects fly out of the book and settle around it. Every card and line is a link. */
export function createFinale(kit: Kit, locale: Locale, pictures: readonly Texture[]): SceneModule {
  const group = new Group();
  const cards = CARDS.map((place, i) => {
    const w = place.w * 1.1;
    const card = createCard(kit, pictures[i]!, w);
    card.rotation.order = 'ZYX';
    group.add(card);
    const { h, face } = card.userData as { h: number; face: MeshStandardMaterial };
    const wide: Spot = { x: place.x * 1.1, y: place.y * 1.02, z: place.z, rx: -3 * place.y, ry: 3 * place.x, rz: place.turn, w };
    const [x, y] = columns[uprightOrder.indexOf(place)]!;
    const tall: Spot = { x, y, z: 0.2, rx: 0, ry: 0, rz: place.turn * 0.4, w: place.id === 'grocery' ? 0.36 : 1.18 };
    const project = projects.find((p) => p.id === place.id);
    if (!project) throw new Error(`No project ${place.id}`);
    const first = early[place.id];
    return { id: place.id, card, w, h, face, wide, tall, first, start: first ? 52.3 : 53.7 + 0.1 * i, project };
  });

  const c = copy[locale];
  const email = locale === 'tr' ? 'E-posta' : 'Email';
  const lines = [
    { id: 'projects', href: `${pagePath('home', locale)}#work`, label: c.projects },
    { id: 'cv', href: profile.publicCv[locale], label: 'CV' },
    { id: 'linkedin', href: profile.linkedin, label: 'LinkedIn' },
    { id: 'github', href: profile.github, label: 'GitHub' },
    { id: 'email', href: `mailto:${profile.email}`, label: email },
  ];

  const corner = new Vector3();
  const box = (points: readonly { x: number; y: number }[]) => {
    const xs = points.map((p) => p.x);
    const ys = points.map((p) => p.y);
    const x = Math.min(...xs);
    const y = Math.min(...ys);
    return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
  };
  let upright = false;
  const mix = (a: number, b: number, k: number) => a + (b - a) * k;

  return {
    group,
    update({ t, hover, lit }, state) {
      upright = state.upright;
      group.visible = t > CLICK_AT;
      if (!group.visible) return;
      cards.forEach(({ id, card, w, face, wide, tall, first, start }, i) => {
        const end = upright ? tall : wide;
        const pop = first ? ramp(t, CLICK_AT + 0.015 * i, CLICK_AT + 0.45 + 0.015 * i) : 0;
        const fly = ramp(t, start, start + 1.6);
        const from: Spot = first ?? { x: 0.3 * Math.sign(end.x), y: 0, z: 0.25, rx: 0, ry: 0, rz: end.rz * 6, w: 0.1 };
        const shown = first ? pop : ramp(t, start, start + 0.25);
        card.visible = shown > 0;
        const over = id === hover ? lit : 0;
        // Cards travel in an arc, the farther the higher.
        const arc = Math.sin(Math.PI * fly) * 0.9;
        card.position.set(
          mix(first ? mix(0.62, from.x, pop) : from.x, end.x, fly),
          mix(first ? mix(0.1, from.y, pop) : from.y, end.y, fly),
          mix(first ? mix(0.2, from.z, pop) : from.z, end.z, fly) + arc + 0.12 * over,
        );
        card.rotation.set(
          mix(from.rx, end.rx, fly) * (1 - over) * RAD, mix(from.ry, end.ry, fly) * (1 - over) * RAD, mix(from.rz, end.rz, fly) * (1 - 0.5 * over) * RAD,
        );
        card.scale.setScalar(Math.max(0.001, (mix(from.w, end.w, fly) / w) * shown * (1 + 0.04 * over)));
        // Under the pointer the coloured light leaves and the screen shows its own colours.
        face.color.setScalar(1 - 0.92 * over);
        face.emissiveIntensity = mix(0.1, 0.95, over);
      });
    },
    hotspots({ t }, project: Project): Hotspot[] {
      if (t < 56.6) return [];
      const onCard = cards.map(({ id, card, w, h, project: own }) => ({
        id,
        href: own.links[0]!.href,
        label: own.title,
        ...box([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => {
          corner.set((x! * w) / 2, (y! * h) / 2, 0.012);
          card.updateMatrixWorld();
          card.localToWorld(corner);
          return project(corner.x, corner.y, corner.z);
        })),
      }));
      const { x, top, w, row } = NAME_LINKS_PX;
      const onLines = lines.map((line, i) => ({
        ...line,
        chip: upright,
        ...box([[x, top + i * row], [x + w, top + i * row], [x + w, top + (i + 1) * row], [x, top + (i + 1) * row]].map(([px, py]) =>
          project(...onPage(Math.min(px!, PAGE_PX.w), py!)),
        )),
      }));
      return [...onLines, ...onCard];
    },
  };
}
