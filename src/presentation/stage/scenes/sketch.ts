import { type BufferGeometry, Group, Mesh, MeshStandardMaterial, type Texture } from 'three';
import { PAGE_PX, PHONE_PX } from '../../layout';
import { ramp } from '../../timeline';
import { type Kit, PAPER } from '../materials';
import type { SceneModule } from '../module';
import { ROWS_DRAWN, screenRows, sketchRows } from '../pen';

/** The drawing on the right-hand page, and the real Grocery screen that replaces it row by row. */
export function createSketch(kit: Kit, page: BufferGeometry, pictures: { sketch: Texture; list: Texture }): SceneModule {
  const group = new Group();
  const uniforms = {
    uSketch: { value: pictures.sketch },
    uList: { value: pictures.list },
    uGrainMap: { value: kit.paperGrain },
    uSketchRows: { value: 0 },
    uScreenRows: { value: 0 },
    uFade: { value: 1 },
  };
  const material = new MeshStandardMaterial({ color: PAPER, roughness: 0.85, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const { x, y, w, h, r } = PHONE_PX;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vPage;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvPage = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec2 vPage;
         uniform sampler2D uSketch, uList, uGrainMap;
         uniform float uSketchRows, uScreenRows, uFade;
         const vec4 PHONE = vec4(${x}.0, ${y}.0, ${w}.0, ${h}.0);
         const float ROWS = ${ROWS_DRAWN}.0;
         // 1 where the pencil has already been after \`rows\` rows; pen.ts moves the tip the same way.
         float done(vec2 px, float rows, float wobble) {
           float band = PHONE.w / ROWS;
           float row = (px.y + wobble - PHONE.y) / band;
           float n = min(floor(rows), ROWS - 1.0);
           float along = rows - n;
           float rightward = mod(n, 2.0) < 0.5 ? 1.0 : -1.0;
           float at = clamp((px.x - PHONE.x) / PHONE.z, 0.0, 1.0);
           float passed = rightward > 0.0 ? along - at : at - (1.0 - along);
           passed += (row - n - along) * 0.10 + wobble / PHONE.z;
           if (rows >= ROWS) return 1.0;
           return row < n ? 1.0 : row < n + 1.0 ? smoothstep(-0.006, 0.006, passed) : 0.0;
         }
         float inPhone(vec2 px) {
           vec2 d = abs(px - PHONE.xy - PHONE.zw * 0.5) - PHONE.zw * 0.5 + ${r}.0;
           return 1.0 - smoothstep(-1.5, 1.5, length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - ${r}.0);
         }`,
      )
      .replace(
        '#include <map_fragment>',
        `vec2 px = vec2(vPage.x * ${PAGE_PX.w}.0, (1.0 - vPage.y) * ${PAGE_PX.h}.0);
         float tooth = texture2D(uGrainMap, vPage * vec2(5.0, 6.5)).r;
         float loose = (texture2D(uGrainMap, px / 2600.0, 3.0).r - 0.5) * 160.0;
         float drawn = done(px, uSketchRows, loose * 0.4);
         float real = uScreenRows > 0.0 ? done(px, uScreenRows, loose) * inPhone(px) : 0.0;
         vec4 pencil = texture2D(uSketch, vPage);
         pencil.a *= drawn * (1.0 - real);
         // Hatching where the pencil is at work: the edge between the drawing and the real screen.
         float band = PHONE.w / ROWS;
         float ahead = (px.y - PHONE.y) / band - uScreenRows;
         float near = uScreenRows > 0.0 && uScreenRows < ROWS ? smoothstep(1.3, 0.5, ahead) * smoothstep(-0.9, -0.1, ahead) : 0.0;
         float line = abs(fract((px.x + px.y * 0.38 + loose * 0.07) / 13.0) - 0.5);
         float hatch = near * inPhone(px) * smoothstep(0.24, 0.12, line) * smoothstep(0.30, 0.42, tooth) * 0.85;
         vec2 shot = (px - PHONE.xy) / PHONE.zw;
         vec3 screen = texture2D(uList, vec2(shot.x, 1.0 - shot.y * ${((h / w) * (390 / 844)).toFixed(5)})).rgb;
         vec3 ink = mix(pencil.rgb, vec3(0.03), 0.4);
         float alpha = max(pencil.a, hatch);
         vec3 printed = mix(ink, screen * vec3(1.0, 0.95, 0.86), real * (1.0 - hatch));
         diffuseColor = vec4(printed, max(alpha, real) * uFade);`,
      );
  };
  const mesh = new Mesh(page, material);
  mesh.receiveShadow = true;
  group.add(mesh);
  return {
    group,
    update({ t }) {
      uniforms.uFade.value = 1 - ramp(t, 14.2, 15.2);
      group.visible = t > 5.8 && uniforms.uFade.value > 0;
      uniforms.uSketchRows.value = sketchRows(t);
      uniforms.uScreenRows.value = screenRows(t);
    },
  };
}
