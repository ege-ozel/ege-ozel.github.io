import { type BufferGeometry, CircleGeometry, Color, Group, Mesh, MeshBasicMaterial } from 'three';
import { beatAt, ramp } from '../../timeline';
import { pageHeight } from '../leaf';
import { canvasTexture, type Kit } from '../materials';
import type { SceneModule } from '../module';
import { createDisplay } from './chronobeatDisplay';
import { createPageRings } from './pageRings';

const RAD = Math.PI / 180;
const X = 0.86;
const R = 0.66;

export function createChronobeat(kit: Kit, page: BufferGeometry): SceneModule {
  const group = new Group();
  const dial = new Group();
  dial.rotation.order = 'ZYX';
  group.add(dial);

  const texture = canvasTexture(768, 768, () => {});
  const paint = createDisplay(texture.image.getContext('2d')!);
  const face = new Mesh(new CircleGeometry(R, 128), new MeshBasicMaterial({ map: texture, toneMapped: false }));
  const rim = new Mesh(new CircleGeometry(R + 0.012, 128), kit.plain('#2f7a5f', { rough: 0.3, metal: 0.5 }));
  rim.position.z = -0.004;
  rim.castShadow = true;
  dial.add(rim, face);

  const ripples = createPageRings(page, new Color().setRGB(0.3, 0.95, 0.85), [X, -0.02], 0.92);
  group.add(ripples.mesh);
  const clock = { index: 0, phase: 0 };
  const radii: [number, number, number] = [0, 0, 0];
  const power: [number, number, number] = [0, 0, 0];

  return {
    group,
    still() {
      ripples.mesh.visible = false;
    },
    update(view) {
      const { t } = view;
      const up = ramp(t, 40.55, 41) * (1 - ramp(t, 48.9, 49.7));
      group.visible = up > 0.001;
      if (!group.visible) return;
      dial.position.set(X, 0.12, pageHeight(X) + 0.02 + 0.78 * up);
      dial.rotation.set(82 * up * RAD, 0, -9 * RAD);
      dial.scale.setScalar(0.4 + 0.6 * up);

      const beat = beatAt(view, clock);
      if (paint(view, beat ? (beat.index % 4 + beat.phase) / 4 : -1)) texture.needsUpdate = true;
      ripples.mesh.visible = view.display === 'circle' && !!beat;
      if (!ripples.mesh.visible) return;
      const spread = clock.phase;
      radii[0] = 0.3 + 0.18 * spread;
      radii[1] = 0.48 + 0.18 * spread;
      radii[2] = 0.66 + 0.18 * spread;
      power[0] = up * (1 - 0.4 * spread);
      power[1] = up * (0.6 - 0.28 * spread);
      power[2] = up * 0.32 * (1 - spread);
      ripples.set(radii, power);
    },
  };
}
