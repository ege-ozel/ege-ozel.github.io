import { type BufferGeometry, Color, ExtrudeGeometry, Group, Mesh, Shape } from 'three';
import type { PresentationCopy } from '../../copy';
import { CLICK_AT, ramp } from '../../timeline';
import { pageHeight } from '../leaf';
import type { Kit } from '../materials';
import type { SceneModule } from '../module';
import { createPageRings } from './pageRings';

const RAD = Math.PI / 180;
const HIT = { x: 0.62, y: 0.1, z: pageHeight(0.62) + 0.012 };

/** A cursor comes in, presses the page, and rings run out from it. */
export function createClick(kit: Kit, page: BufferGeometry, text: PresentationCopy): SceneModule {
  const group = new Group();
  const shape = new Shape();
  ([[0, 0], [0, -0.92], [0.21, -0.72], [0.36, -1.05], [0.52, -0.98], [0.38, -0.66], [0.66, -0.66]] as const).forEach(([x, y], i) =>
    i ? shape.lineTo(x, y) : shape.moveTo(x, y),
  );
  const arrow = new Mesh(
    new ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelOffset: -0.02, bevelSegments: 5 }),
    kit.plain(new Color().setRGB(0.86, 0.87, 0.86), { rough: 0.32, coat: 0.5 }),
  );
  arrow.castShadow = true;
  arrow.scale.setScalar(0.8);
  arrow.rotation.set(-13 * RAD, -5 * RAD, 4 * RAD, 'ZYX');
  const rings = createPageRings(page, new Color(1, 1, 1), [HIT.x, HIT.y]);
  group.add(arrow, rings.mesh);

  return {
    group,
    update({ t }) {
      group.visible = t > 49.2 && t < 53.4;
      if (!group.visible) return;
      const come = ramp(t, 49.3, CLICK_AT - 0.15);
      const leave = ramp(t, 52.6, 53.3);
      const press = Math.exp(-(((t - CLICK_AT) / 0.09) ** 2));
      arrow.position.set(
        HIT.x + 1.9 * (1 - come) + 1.6 * leave,
        HIT.y - 1.5 * (1 - come) - 1.6 * leave,
        HIT.z + 0.09 + 0.7 * (1 - come) + 0.8 * leave - 0.07 * press,
      );
      const since = Math.max(0, t - CLICK_AT);
      const out = 1 - Math.exp(-since * 2.4);
      const fade = ramp(since, 0, 0.08) * (1 - ramp(since, 1.4, 2.4));
      rings.set([0.13 * out, 0.31 * out, 0.55 * out], [fade, fade * 0.75, fade * 0.4]);
    },
    labels({ t }, project) {
      const opacity = ramp(t, 49.4, 49.9) * (1 - ramp(t, 52.4, 52.9));
      return opacity > 0 ? [{ id: 'tap', text: text.tapBook, ...project(HIT.x, HIT.y + 0.32, HIT.z), opacity, bright: true }] : [];
    },
  };
}
