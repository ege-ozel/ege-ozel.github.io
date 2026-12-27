import { Group, Mesh, MeshStandardMaterial, PlaneGeometry, Quaternion, Vector3 } from 'three';
import { FIRST_LINE, firstLineAt, onPage } from '../poses';
import { canvasTexture, type Kit, seeded } from '../materials';
import type { SceneModule } from '../module';
import { penAt } from '../pen';
import { createPencil } from '../props';

/** The pencil, and its first line seen from a few centimetres away. */
export function createCloser(kit: Kit): SceneModule {
  const group = new Group();
  const pencil = createPencil(kit);
  group.add(pencil);

  // Graphite catches on the paper's tooth: dense in the middle of the stroke, broken at its edges.
  const texture = canvasTexture(2048, 40, (c) => {
    const random = seeded(5);
    const drawn = c.createImageData(2048, 40);
    for (let y = 0; y < 40; y++) {
      for (let x = 0; x < 2048; x++) {
        const across = Math.abs(y - 19.5 - 2 * Math.sin(x / 90)) / 17;
        const on = random() > 0.12 + across * across * 0.9;
        drawn.data.set([34, 33, 33, on ? 205 + 50 * random() : 0], (y * 2048 + x) * 4);
      }
    }
    c.putImageData(drawn, 0, 0);
  });
  const [x0, y, z] = onPage(FIRST_LINE.from, FIRST_LINE.y);
  const [x1] = onPage(FIRST_LINE.to, FIRST_LINE.y);
  const line = new PlaneGeometry(x1 - x0, 0.011, 60, 1);
  line.translate((x1 - x0) / 2, 0, 0);
  const position = line.getAttribute('position');
  // Lies on the page, which is not flat.
  for (let i = 0; i < position.count; i++) {
    const at = onPage(FIRST_LINE.from + ((FIRST_LINE.to - FIRST_LINE.from) * position.getX(i)) / (x1 - x0), FIRST_LINE.y);
    position.setZ(i, at[2] - z + 0.0012);
  }
  const graphite = new MeshStandardMaterial({ map: texture, transparent: true, roughness: 0.6 });
  const drawn = { value: 0 };
  graphite.onBeforeCompile = (shader) => {
    shader.uniforms.uDrawn = drawn;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uDrawn;')
      .replace('#include <map_fragment>', '#include <map_fragment>\nif (vMapUv.x > uDrawn) discard;');
  };
  const stroke = new Mesh(line, graphite);
  stroke.position.set(x0, y, z);
  group.add(stroke);

  const up = new Vector3(0, 0, 1);
  const turn = new Quaternion();
  const direction = new Vector3();
  return {
    group,
    update({ t }) {
      group.visible = t < 13.3;
      if (!group.visible) return;
      const pen = penAt(t);
      pencil.visible = pen.visible;
      pencil.position.set(...pen.tip);
      pencil.quaternion.copy(turn.setFromUnitVectors(up, direction.set(...pen.toward).normalize()));
      drawn.value = firstLineAt(t);
      graphite.opacity = 1 - Math.min(1, Math.max(0, (t - 6.8) / 0.4));
      stroke.visible = graphite.opacity > 0;
    },
  };
}
