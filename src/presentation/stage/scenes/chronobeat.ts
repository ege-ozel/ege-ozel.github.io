import {
  AdditiveBlending, BoxGeometry, type BufferGeometry, CanvasTexture, CircleGeometry, Color, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial,
  PlaneGeometry, Quaternion, ShaderMaterial, SphereGeometry, TorusGeometry, Vector3,
} from 'three';
import { beatAt, ramp } from '../../timeline';
import { pageHeight } from '../leaf';
import { canvasTexture, type Kit } from '../materials';
import type { SceneModule } from '../module';
import { createPageRings } from './pageRings';

const RAD = Math.PI / 180;
const X = 0.86;
const R = 0.66;
const TICKS = 48;
const TEAL = new Color().setRGB(0.1, 0.69, 0.62);
const GOLD = new Color().setRGB(1, 0.42, 0.02);
const DIM = new Color().setRGB(0.07, 0.3, 0.27);

/** Chronobeat's round display standing on the page. It keeps the visitor's tempo as well. */
export function createChronobeat(kit: Kit, page: BufferGeometry): SceneModule {
  const group = new Group();
  const dial = new Group();
  dial.rotation.order = 'ZYX';
  group.add(dial);

  const glow = kit.plain(TEAL, { rough: 0.3, glow: '#fff', power: 1.1 });
  glow.emissive.copy(TEAL);
  const dim = kit.plain(DIM, { rough: 0.35, metal: 0.5 });
  const ring = new Mesh(new TorusGeometry(R, 0.016, 12, 160), glow);
  ring.castShadow = true;
  dial.add(ring, new Mesh(new TorusGeometry(R * 0.42, 0.01, 10, 96), dim));
  const face = new Mesh(new CircleGeometry(R * 0.4, 64), kit.plain(new Color().setRGB(0.01, 0.02, 0.022), { rough: 0.35 }));
  face.material.side = 2;
  dial.add(face);

  // Light around the ring, drawn rather than computed as a second pass over the picture.
  const halo = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: { uPower: { value: 0 }, uColor: { value: TEAL } },
    vertexShader: 'varying vec2 vAt;\nvoid main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vAt; uniform float uPower; uniform vec3 uColor;
      void main() { float d = abs(length(vAt) - ${R}); gl_FragColor = vec4(uColor * uPower * (exp(-d * 24.0) * 0.55 + exp(-d * 7.0) * 0.10), 1.0); }`,
  });
  const haze = new Mesh(new PlaneGeometry(2.4, 2.4), halo);
  haze.position.z = -0.03;
  dial.add(haze);

  const ticks = new InstancedMesh(new BoxGeometry(1, 1, 0.012), new MeshBasicMaterial({ color: '#fff' }), TICKS);
  const matrix = new Matrix4();
  const turn = new Quaternion();
  const axis = new Vector3(0, 0, 1);
  for (let i = 0; i < TICKS; i++) {
    const a = Math.PI / 2 - (2 * Math.PI * i) / TICKS;
    const major = i % 12 === 0;
    const inner = R * (major ? 0.76 : 0.84);
    const middle = (inner + R * 0.9) / 2;
    ticks.setMatrixAt(i, matrix.compose(
      new Vector3(middle * Math.cos(a), middle * Math.sin(a), 0), turn.setFromAxisAngle(axis, a),
      new Vector3(R * 0.9 - inner, major ? 0.022 : 0.012, 1),
    ));
    ticks.setColorAt(i, DIM);
  }
  dial.add(ticks);

  const balls = Array.from({ length: 4 }, (_, k) => {
    const material = kit.plain(DIM, { rough: 0.3, glow: '#fff', power: 0 });
    material.emissive.copy(k === 0 ? GOLD : TEAL);
    const ball = new Mesh(new SphereGeometry(0.05, 28, 18), material);
    const a = Math.PI / 2 - (k * Math.PI) / 2;
    ball.position.set(R * Math.cos(a), R * Math.sin(a), 0);
    ball.castShadow = true;
    dial.add(ball);
    return ball;
  });

  let written = 0;
  const write = (c: CanvasRenderingContext2D, bpm: number) => {
    c.clearRect(0, 0, 512, 512);
    c.fillStyle = '#eafbf8';
    c.textAlign = 'center';
    c.font = '650 190px "Geist Variable", Geist, sans-serif';
    c.fillText(String(bpm), 256, 288);
    c.font = '600 60px "Geist Variable", Geist, sans-serif';
    c.fillText('BPM', 256, 372);
    written = bpm;
  };
  const number: CanvasTexture = canvasTexture(512, 512, (c) => write(c, 120));
  const plate = new Mesh(new PlaneGeometry(0.44, 0.44), new MeshBasicMaterial({ map: number, transparent: true, depthWrite: false }));
  plate.position.z = 0.012;
  dial.add(plate);

  const ripples = createPageRings(page, new Color().setRGB(0.3, 0.95, 0.85), [X, -0.02], 0.92);
  group.add(ripples.mesh);
  const color = new Color();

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

      if (written !== view.bpm) {
        write((number.image as HTMLCanvasElement).getContext('2d')!, view.bpm);
        number.needsUpdate = true;
      }

      const beat = beatAt(view);
      const flash = beat ? Math.exp(-beat.phase * 4.5) : 0;
      const at = beat ? beat.index % 4 : -1;
      glow.emissiveIntensity = 0.75 + 0.45 * flash;
      halo.uniforms.uPower!.value = up * (0.35 + 0.65 * flash);
      balls.forEach((ball, k) => {
        const on = k === at ? flash : 0;
        ball.material.emissiveIntensity = on * 0.95;
        ball.material.color.lerpColors(DIM, k === 0 ? GOLD : TEAL, on);
        ball.scale.setScalar(1 + 0.7 * on);
      });
      const hand = beat ? ((at + beat.phase) / 4) * TICKS : -100;
      for (let i = 0; i < TICKS; i++) {
        const behind = (((hand - i) % TICKS) + TICKS) % TICKS;
        const k = beat ? Math.exp(-behind * 0.28) : 0;
        ticks.setColorAt(i, color.lerpColors(DIM, TEAL, k).multiplyScalar(0.6 + 1.1 * k));
      }
      ticks.instanceColor!.needsUpdate = true;
      const spread = beat ? beat.phase : 0;
      const fade = up * (beat ? 1 : 0);
      ripples.set(
        [0.3 + 0.18 * spread, 0.48 + 0.18 * spread, 0.66 + 0.18 * spread],
        [fade * (1 - 0.4 * spread), fade * (0.6 - 0.28 * spread), fade * 0.32 * (1 - spread)],
      );
    },
  };
}
