import { type BufferGeometry, Color, Mesh, ShaderMaterial, Vector2, Vector3 } from 'three';

/**
 * Three rings of light on the paper. Drawn on the page's own shape, so they follow its curve at
 * any size.
 */
export function createPageRings(page: BufferGeometry, color: Color, center: [number, number], squash = 1) {
  const uniforms = {
    uColor: { value: color },
    uCenter: { value: new Vector2(...center) },
    uRadii: { value: new Vector3() },
    uPower: { value: new Vector3() },
    uWidth: { value: 0.005 },
  };
  const material = new ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
    vertexShader: 'varying vec2 vAt;\nvoid main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vAt;
      uniform vec3 uColor, uRadii, uPower;
      uniform vec2 uCenter;
      uniform float uWidth;
      void main() {
        vec2 d = vAt - uCenter;
        d.y /= ${squash.toFixed(2)};
        float r = length(d);
        float blur = fwidth(r);
        float light = 0.0;
        for (int i = 0; i < 3; i++) {
          float off = abs(r - uRadii[i]);
          light += uPower[i] * (smoothstep(uWidth + blur, uWidth - blur * 0.5, off) + 0.22 * exp(-off * 26.0));
        }
        if (light < 0.004) discard;
        gl_FragColor = vec4(uColor * (0.8 + 0.4 * light), min(1.0, light));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new Mesh(page, material);
  return {
    mesh,
    set(radii: [number, number, number], power: [number, number, number]) {
      uniforms.uRadii.value.set(...radii);
      uniforms.uPower.value.set(...power);
    },
  };
}
