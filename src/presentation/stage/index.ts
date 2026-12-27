import {
  AgXToneMapping, Color, HemisphereLight, Mesh, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PointLight, Scene, ShaderChunk, SpotLight,
  Vector3, WebGLRenderer,
} from 'three';
import type { Locale } from '../../types';
import { lightAt } from '../light';
import type { Tier } from '../quality';
import { ramp, scenes } from '../timeline';
import type { Stage, View } from '../view';
import { type Book, createBook, type Spread } from './book';
import { createKit } from './materials';
import type { Project, SceneModule } from './module';
import { poseAt } from './poses';

// AgX alone is flat; the approved frames use its higher-contrast look. Same curve, a little steeper
// and with a little more colour.
const CURVE = 'color = agxDefaultContrastApprox( color );';
if (!ShaderChunk.tonemapping_pars_fragment.includes(CURVE)) throw new Error('three.js changed its AgX curve');
ShaderChunk.tonemapping_pars_fragment = ShaderChunk.tonemapping_pars_fragment.replace(
  CURVE,
  `${CURVE}
  color = pow( max( color, vec3( 0.0 ) ), vec3( 1.3 ) );
  color = mix( vec3( dot( color, vec3( 0.2126, 0.7152, 0.0722 ) ) ), color, 1.18 );`,
);

const TEX = '/media/presentation/tex';
const tiers: Record<Tier, { dpr: number; shadow: number }> = {
  high: { dpr: 2, shadow: 2048 },
  medium: { dpr: 1.5, shadow: 1024 },
  low: { dpr: 1, shadow: 0 },
};

/** Which page is open, and when it turns. */
const turns: readonly { at: number; until: number; from: Spread; to: Spread }[] = [
  { at: 14.4, until: 16.4, from: 'sketch', to: 'grocery' },
  { at: 24, until: 25.6, from: 'grocery', to: 'trackmesh' },
  { at: 39.6, until: 41, from: 'trackmesh', to: 'chronobeat' },
  { at: 52.9, until: 54.6, from: 'chronobeat', to: 'name' },
];
function showBook(book: Book, t: number): void {
  const turn = turns.filter((x) => t >= x.at).at(-1);
  if (turn) book.show(turn.from, turn.to, ramp(t, turn.at, turn.until));
  else book.show('sketch', 'sketch', 1);
}

export async function createStage(
  canvas: HTMLCanvasElement,
  options: { locale: Locale; tier: Tier; onLost(): void },
): Promise<Stage> {
  const { locale } = options;
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = AgXToneMapping;
  renderer.toneMappingExposure = 1.5;
  renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene();
  scene.background = new Color('#0d0f12');
  const camera = new PerspectiveCamera(30, 1, 0.05, 60);
  camera.up.set(0, 0, 1);

  let disposed = false;
  const lost = (event: Event) => {
    event.preventDefault();
    if (!disposed) options.onLost();
  };
  canvas.addEventListener('webglcontextlost', lost);

  const kit = createKit(renderer);
  const page = (name: string) => kit.picture(`${TEX}/${name}.webp`);
  const [grocery, trackmesh, chronobeat, nameLeft, nameRight] = await Promise.all([
    page(`grocery-${locale}`), page(`trackmesh-${locale}`), page(`chronobeat-${locale}`), page('name-left'), page(`name-${locale}`),
  ]);
  const book = createBook(kit, {
    sketch: { left: null, right: null },
    grocery: { left: grocery, right: null },
    trackmesh: { left: trackmesh, right: null },
    chronobeat: { left: chronobeat, right: null },
    name: { left: nameLeft, right: nameRight },
  });
  scene.add(book.group);

  kit.woodGrain.repeat.set(5, 14);
  const deskMaterial = kit.plain('#ffffff', { rough: 0.55 });
  deskMaterial.map = kit.woodGrain;
  const desk = new Mesh(new PlaneGeometry(40, 40), deskMaterial);
  desk.receiveShadow = true;
  scene.add(desk);

  // The key light casts the only shadow; the scene's colours come from behind, the right and the left.
  const key = new SpotLight('#fff', 1, 0, 0.62, 0.9, 2);
  key.position.set(-3.6, 2.6, 4.4);
  key.castShadow = true;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.012;
  key.shadow.radius = 5;
  key.shadow.camera.near = 2;
  key.shadow.camera.far = 14;
  const fill = new HemisphereLight('#fff', '#3a322a', 1);
  fill.position.set(-0.4, -0.8, 1);
  const [back, side, leftNear, leftFar] = Array.from({ length: 4 }, () => new PointLight('#fff', 1, 0, 2));
  scene.add(key, key.target, fill, back!, side!, leftNear!, leftFar!);

  const modules: { scene: (typeof scenes)[number]; module: SceneModule }[] = [];

  let tier = options.tier;
  let size = { width: 1, height: 1, dpr: 1 };
  const applySize = () => {
    renderer.setPixelRatio(Math.min(size.dpr, tiers[tier].dpr));
    renderer.setSize(size.width, size.height, false);
    camera.aspect = size.width / size.height;
  };
  const applyTier = () => {
    const { shadow } = tiers[tier];
    renderer.shadowMap.enabled = shadow > 0;
    key.castShadow = shadow > 0;
    key.shadow.mapSize.set(shadow || 1, shadow || 1);
    key.shadow.map?.dispose();
    key.shadow.map = null;
    applySize();
  };
  applyTier();

  const setLights = (t: number) => {
    const light = lightAt(t);
    // On the last frame the lights move to the corners, around the wall of projects.
    const wide = ramp(t, 53, 55.5);
    const near = 1 - ramp(t, 3.6, 6.5);
    key.color.set(light.key);
    key.intensity = light.keyPower * (62 - 30 * near + 90 * wide);
    key.position.set(-3.6 + 3 * wide, 2.6 - wide, 4.4 + 2.1 * wide);
    fill.color.set(light.key);
    fill.intensity = light.keyPower * (0.62 - 0.25 * near);
    for (const [lamp, color, power] of [[back!, light.right, 22], [side!, light.right, 13], [leftNear!, light.left, 11], [leftFar!, light.left, 11]] as const) {
      // On paper the interface gold turns orange; lamps lean towards yellow to look the same.
      lamp.color.set(color);
      lamp.color.g += 0.2 * Math.max(0, lamp.color.r - lamp.color.b);
      lamp.intensity = power * (color === light.right ? light.rightPower : light.leftPower);
    }
    back!.position.set(0.1 + 1.1 * wide, 3.4 - 7.4 * wide, 3 - 1.5 * wide);
    side!.position.set(3.4 + 1.3 * wide, 1.2 - 0.2 * wide, 1.6 - 0.1 * wide);
    leftNear!.position.set(-4.6, -0.4, 1.5);
    leftFar!.position.set(-1.6, 3.7, 1.5);
  };

  let view: View | null = null;
  const point = new Vector3();
  const project: Project = (x, y, z) => {
    point.set(x, y, z).project(camera);
    return { x: ((point.x + 1) / 2) * size.width, y: ((1 - point.y) / 2) * size.height };
  };

  const place = (next: View) => {
    const pose = poseAt(next.t, camera.aspect);
    // The pointer leans the view by at most three degrees around what it looks at.
    const [px, py] = next.pointer;
    const lean = (3 * Math.PI) / 180;
    camera.position.set(...pose.position);
    point.set(...pose.target);
    const offset = camera.position.clone().sub(point);
    offset.applyAxisAngle(camera.up, -px * lean);
    offset.z *= 1 + py * 0.05;
    camera.position.copy(point).add(offset);
    camera.fov = pose.fov;
    camera.lookAt(point);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  };

  const update = (next: View) => {
    view = next;
    showBook(book, next.t);
    setLights(next.t);
    place(next);
    for (const { scene: own, module } of modules) module.update(next, { local: next.t - own.start, upright: camera.aspect < 1 });
  };

  await renderer.compileAsync(scene, camera);

  return {
    render(next) {
      update(next);
      renderer.render(scene, camera);
    },
    resize(width, height, dpr) {
      size = { width, height, dpr };
      applySize();
    },
    setTier(next) {
      tier = next;
      applyTier();
    },
    hotspots: () => (view ? modules.flatMap(({ module }) => module.hotspots?.(view!, project) ?? []) : []),
    labels: () => (view ? modules.flatMap(({ module }) => module.labels?.(view!, project) ?? []) : []),
    dispose() {
      disposed = true;
      canvas.removeEventListener('webglcontextlost', lost);
      kit.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
