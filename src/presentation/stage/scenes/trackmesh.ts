import {
  BoxGeometry, Color, ExtrudeGeometry, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, Path, Quaternion, SphereGeometry, Vector3,
} from 'three';
import type { PresentationCopy } from '../../copy';
import { CHANGED, CHUNKS, shareAt, shareState } from '../../share';
import { ramp } from '../../timeline';
import { pageHeight } from '../leaf';
import { canvasTexture, type Kit, seeded } from '../materials';
import type { SceneModule } from '../module';
import { roundedRect } from '../props';

const RAD = Math.PI / 180;
const Z = pageHeight(0.8);
const HOT = new Color().setRGB(1, 0.42, 0.012);
const SIZE = 0.19;
const STEP = SIZE + 0.035;
const DOTS = 26;

/** The example file's waveform, 24 slices side by side. */
function waveform() {
  return canvasTexture(CHUNKS * 96, 96, (c) => {
    const random = seeded(17);
    c.fillStyle = '#1d1b18';
    for (let i = 0; i < CHUNKS; i++) {
      for (let bar = 0; bar < 9; bar++) {
        const swell = 0.35 + 0.65 * Math.abs(Math.sin(i * 1.7 + bar * 0.35));
        const h = 8 + 62 * swell * (0.45 + 0.55 * random()) * Math.sin((Math.PI * (bar + 1)) / 10);
        c.beginPath();
        c.roundRect(i * 96 + 14 + bar * 7.6, 48 - h / 2, 4.6, h, 2.3);
        c.fill();
      }
    }
  });
}

/** One studio: a paper folder and the file's 24 parts above it. */
interface Studio {
  root: Group;
  parts: InstancedMesh;
  lit: InstancedBufferAttribute;
  at: Vector3;
  turn: Quaternion;
}

/**
 * A 96 MiB file in 24 parts. Everything here follows one number, the sharing progress, so the
 * slider, the panel and the paper can never disagree.
 */
export function createTrackmesh(kit: Kit, text: PresentationCopy): SceneModule {
  const group = new Group();
  const folderPaper = kit.paper(null, new Color().setRGB(0.62, 0.5, 0.33));
  const wave = waveform();

  const block = new ExtrudeGeometry(roundedRect(SIZE - 0.016, SIZE - 0.016, 0.014), {
    depth: 0.05, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2, curveSegments: 4,
  });
  block.translate(0, 0, -0.025);
  const chunkMaterial = kit.plain(new Color().setRGB(0.74, 0.68, 0.57), { rough: 0.85 });
  chunkMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.uWave = { value: wave };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aLit;\nvarying float vLit;\nvarying vec3 vSlice;\nvarying float vFace;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vLit = aLit;
        vSlice = vec3(position.xy / ${SIZE.toFixed(3)} + 0.5, float(gl_InstanceID));
        vFace = normal.z;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uWave;\nvarying float vLit;\nvarying vec3 vSlice;\nvarying float vFace;')
      .replace('#include <map_fragment>', `
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${HOT.r}, ${HOT.g}, ${HOT.b}), vLit);
        float bars = vFace > 0.9 ? texture2D(uWave, vec2((floor(vSlice.z + 0.5) + clamp(vSlice.x, 0.02, 0.98)) / ${CHUNKS}.0, vSlice.y)).a : 0.0;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012, 0.011, 0.01), bars);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(${HOT.r}, ${HOT.g}, ${HOT.b}) * vLit * 0.42 * (1.0 - bars);`);
  };

  const studio = (x: number, yaw: number): Studio => {
    const root = new Group();
    root.position.set(x, 0.42, Z);
    root.rotation.z = yaw;
    const wall = (w: number, h: number, px: number, py: number, pz: number, tilt = 0) => {
      const mesh = new Mesh(new BoxGeometry(w, 0.03, h), folderPaper);
      mesh.position.set(px, py, pz);
      mesh.rotation.x = tilt * RAD;
      mesh.castShadow = mesh.receiveShadow = true;
      root.add(mesh);
    };
    wall(1.42, 0.62, 0, 0.2, 0.31);
    wall(0.46, 0.1, -0.44, 0.2, 0.66);
    wall(1.42, 0.34, 0, -0.06, 0.165, -12);
    const geometry = block.clone();
    const lit = new InstancedBufferAttribute(new Float32Array(CHUNKS), 1);
    geometry.setAttribute('aLit', lit);
    const parts = new InstancedMesh(geometry, chunkMaterial, CHUNKS);
    parts.castShadow = parts.receiveShadow = true;
    parts.frustumCulled = false;
    group.add(root, parts);
    const turn = new Quaternion()
      .setFromAxisAngle(new Vector3(0, 0, 1), yaw)
      .multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), 82 * RAD));
    return { root, parts, lit, at: new Vector3(x, 0.46, Z + 0.86), turn };
  };
  const sender = studio(-0.86, 0.16);
  const receiver = studio(0.9, -0.16);

  const matrix = new Matrix4();
  const point = new Vector3();
  const size = new Vector3();
  /** Where a part is: together inside the folder, or apart above it. */
  const cell = (s: Studio, i: number, split: number, out: Vector3) => {
    const column = i % 6;
    const row = Math.floor(i / 6);
    // The top row leaves first.
    const own = ramp(split, row * 0.1, 0.7 + row * 0.1);
    const spread = 0.55 + 0.45 * own;
    out.set((column - 2.5) * STEP * spread, (1.5 - row) * STEP * spread - 0.52 * (1 - own), -0.075 * (1 - own));
    return out.applyQuaternion(s.turn).add(s.at);
  };
  const from = cell(sender, CHANGED, 1, new Vector3());
  const to = cell(receiver, CHANGED, 1, new Vector3());
  const along = (k: number, out: Vector3) => {
    const arc = Math.sin(Math.PI * k);
    out.lerpVectors(from, to, k);
    out.y -= 0.28 * arc;
    out.z += 0.3 * arc;
    return out;
  };

  const glowing = kit.plain(HOT, { rough: 0.35, glow: '#ffffff', power: 1 });
  glowing.emissive.copy(HOT);
  glowing.emissiveIntensity = 0.55;
  const flying = new Mesh(block, glowing);
  flying.castShadow = true;
  const dots = new InstancedMesh(new SphereGeometry(1, 10, 8), glowing, DOTS);
  dots.frustumCulled = false;

  // The empty place the part will fill.
  const outline = roundedRect(SIZE + 0.006, SIZE + 0.006, 0.014);
  outline.holes.push(new Path(roundedRect(SIZE - 0.018, SIZE - 0.018, 0.01).getPoints(6)));
  const slot = new Mesh(new ExtrudeGeometry(outline, { depth: 0.012, bevelEnabled: false }), glowing);
  slot.position.copy(to);
  slot.quaternion.copy(receiver.turn);

  const seal = (x: number, y: number, z: number) => {
    const wax = roundedRect(0.1, 0.1, 0.02);
    wax.curves = [];
    for (let i = 0; i <= 90; i++) {
      const a = (2 * Math.PI * i) / 90;
      const r = 0.108 * (1 + 0.035 * Math.sin(9 * a) + 0.012 * Math.sin(5 * a + 1));
      if (i) wax.lineTo(r * Math.cos(a), r * Math.sin(a));
      else wax.moveTo(r * Math.cos(a), r * Math.sin(a));
    }
    const root = new Group();
    const body = new Mesh(
      new ExtrudeGeometry(wax, { depth: 0.025, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 3 }),
      kit.plain(new Color().setRGB(0.02, 0.22, 0.19), { rough: 0.38, coat: 0.4 }),
    );
    body.castShadow = true;
    const tick = kit.plain(new Color().setRGB(1, 0.72, 0.3), { rough: 0.4 });
    for (const [px, py, length, angle] of [[-0.028, -0.018, 0.05, -45], [0.02, 0.003, 0.1, 50]] as const) {
      const bar = new Mesh(new BoxGeometry(length, 0.018, 0.014), tick);
      bar.position.set(px, py, 0.041);
      bar.rotation.z = angle * RAD;
      root.add(bar);
    }
    root.add(body);
    root.position.set(x, y, z);
    root.rotation.set(80 * RAD, 0, 0.16, 'ZYX');
    group.add(root);
    return root;
  };
  const signature = seal(-0.24, 0.27, Z + 0.33);
  const approval = seal(1.42, -0.06, Z + 0.2);

  // The old file: it only makes room after the new one is complete, and it is kept.
  const old = new Mesh(new BoxGeometry(0.62, 0.02, 0.42), folderPaper);
  old.castShadow = true;
  group.add(flying, dots, slot, old);

  const place = (s: Studio, split: number, open: number, missing: boolean) => {
    for (let i = 0; i < CHUNKS; i++) {
      const gone = missing && i === CHANGED;
      size.setScalar(gone ? 0 : open * (0.7 + 0.3 * split));
      s.parts.setMatrixAt(i, matrix.compose(cell(s, i, split, point), s.turn, size));
    }
    s.parts.instanceMatrix.needsUpdate = true;
  };

  let narrow = false;
  const stateAt = (t: number) => {
    const share = shareState(shareAt(t));
    const away = ramp(t, 39.5, 39.95);
    return { share, shown: share.open * (1 - away) };
  };

  return {
    group,
    transfer({ t }, project) {
      const { share, shown } = stateAt(t);
      if (shown < 1 || share.tint < 0.5 || share.travel >= 1) return null;
      const at = project(from.x, from.y, from.z);
      const edge = project(from.x + SIZE / 2, from.y, from.z);
      const side = Math.max(40, 2 * (edge.x - at.x));
      const part = { x: at.x - side / 2, y: at.y - side / 2, w: side, h: side };
      const corners = [-1, 1].flatMap(x => [-1, 1].map(y => {
        point.set(x * 3 * STEP, y * 2 * STEP, 0).applyQuaternion(receiver.turn).add(receiver.at);
        return project(point.x, point.y, point.z);
      }));
      const { x, y, z } = receiver.root.position;
      corners.push(project(x - 0.7, y, z), project(x + 0.7, y, z));
      const left = Math.min(...corners.map(p => p.x));
      const top = Math.min(...corners.map(p => p.y));
      const right = Math.max(...corners.map(p => p.x));
      const bottom = Math.max(...corners.map(p => p.y));
      return { part, studio: { x: left, y: top, w: right - left, h: bottom - top } };
    },
    update({ t, drag }, { placeAt, upright }) {
      narrow = upright;
      const { share, shown } = stateAt(t);
      group.visible = t > 25.5 && shown > 0.001;
      if (!group.visible) return;
      const { split, tint, seal: signed, travel } = share;
      const arrived = travel >= 1;
      for (const s of [sender, receiver]) s.root.scale.set(0.6 + 0.4 * shown, 1, Math.max(0.001, shown));
      place(sender, split, shown, !!drag);
      place(receiver, split, shown, split > 0.98 && !arrived);
      sender.lit.setX(CHANGED, tint);
      sender.lit.needsUpdate = true;
      receiver.lit.setX(CHANGED, arrived ? 1 : 0);
      receiver.lit.needsUpdate = true;

      slot.visible = split > 0.98 && !arrived && shown === 1;
      flying.visible = !!drag || (travel > 0 && !arrived);
      along(travel, flying.position);
      if (drag) placeAt!(drag, flying.position);
      const lift = Math.sin(Math.PI * travel);
      flying.quaternion.slerpQuaternions(sender.turn, receiver.turn, travel);
      flying.rotateZ(-14 * RAD * lift);
      flying.scale.setScalar(1 + 0.12 * lift);
      dots.visible = flying.visible && !drag;
      for (let i = 0; dots.visible && i < DOTS; i++) {
        const k = 0.06 + (i * (travel - 0.12)) / DOTS;
        size.setScalar(travel > 0.14 ? 0.004 + (0.007 * i) / DOTS : 0);
        dots.setMatrixAt(i, matrix.compose(along(k, point), sender.turn, size));
      }
      if (dots.visible) dots.instanceMatrix.needsUpdate = true;

      signature.scale.setScalar(Math.max(0.001, signed * shown * (1 + 0.5 * (1 - signed))));
      const p = shareAt(t);
      const kept = ramp(p, 0.86, 0.94);
      old.visible = p > 0.3;
      old.position.set(1.02, 0.7 + 0.5 * kept, Z + 0.2 + 0.5 * Math.sin(Math.PI * kept) - 0.18 * kept);
      old.rotation.set(-60 * RAD * kept, 0, -0.16);
      old.scale.setScalar(Math.max(0.001, shown));
      const agreed = ramp(p, 0.93, 0.98);
      approval.scale.setScalar(Math.max(0.001, agreed * shown * (1 + 0.5 * (1 - agreed))));
    },
    labels({ t, drag }, project) {
      const { share, shown } = stateAt(t);
      if (t < 25.5 || shown < 0.01) return [];
      const name = (s: Studio) => project(s.at.x, s.at.y, s.at.z + 0.48);
      const out = [
        { id: 'studio-a', text: text.studioA, ...name(sender), opacity: shown },
        { id: 'studio-b', text: text.studioB, ...name(receiver), opacity: shown },
      ];
      if (!drag && share.tint > 0 && share.travel < 1) {
        along(share.travel, point);
        // On a narrow screen the names stand close together; the moving label goes above them.
        out.push({ id: 'changed', text: text.changed, ...project(point.x, point.y, point.z + (narrow ? 0.62 : 0.21)), opacity: share.tint * shown, bright: true } as (typeof out)[number]);
      }
      if (share.seal > 0) {
        const { x, y, z } = signature.position;
        out.push({ id: 'signed', text: text.signed, ...project(x, y, z - 0.25), opacity: share.seal * shown });
      }
      return out;
    },
  };
}
