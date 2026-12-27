import {
  AgXToneMapping, Color, DirectionalLight, HemisphereLight, Mesh, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PointLight, Scene, ShaderChunk, SpotLight,
  Vector3, WebGLRenderer,
} from 'three';
import type { Locale } from '../../types';
import { GOLD, lightAt, TEAL } from '../light';
import type { Tier } from '../quality';
import { ramp, type SceneId, scenes } from '../timeline';
import { type Stage, startView, type View } from '../view';
import { type Book, createBook, type Spread } from './book';
import { createKit, type Kit } from './materials';
import type { Project, SceneModule } from './module';
import { firstTip, poseAt } from './poses';
import { arrange, createBackdrop, type PosterName, posters } from './poster';
import { copy } from '../copy';
import { CARDS } from '../layout';
import { createChronobeat } from './scenes/chronobeat';
import { createClick } from './scenes/click';
import { createCloser } from './scenes/closer';
import { createFinale } from './scenes/finale';
import { createGrocery } from './scenes/grocery';
import { createSketch } from './scenes/sketch';
import { createTrackmesh } from './scenes/trackmesh';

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
  // A small shadow, not none: switching shadows off recompiles every material and freezes the picture for seconds.
  low: { dpr: 1, shadow: 512 },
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

/**
 * Loads and draws the scene. Rejects, with everything released, when a picture is missing or the
 * graphics card is lost before it is ready; `onLost` is only for losing it afterwards.
 */
export async function createStage(
  canvas: HTMLCanvasElement,
  options: { locale: Locale; tier: Tier; onLost(): void },
): Promise<Stage> {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const kit = createKit(renderer);
  let ready = false;
  let disposed = false;
  let failLoading: (error: Error) => void = () => {};
  const lostWhileLoading = new Promise<never>((_, reject) => {
    failLoading = reject;
  });
  const lost = (event: Event) => {
    event.preventDefault();
    if (ready) options.onLost();
    else failLoading(new Error('The graphics card was lost while loading.'));
  };
  canvas.addEventListener('webglcontextlost', lost);
  const dispose = () => {
    disposed = true;
    canvas.removeEventListener('webglcontextlost', lost);
    kit.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  };
  try {
    const stage = await Promise.race([setUp(renderer, kit, options, () => disposed), lostWhileLoading]);
    ready = true;
    return { ...stage, dispose };
  } catch (error) {
    dispose();
    throw error;
  }
}

async function setUp(
  renderer: WebGLRenderer,
  kit: Kit,
  options: { locale: Locale; tier: Tier },
  stopped: () => boolean,
): Promise<Omit<Stage, 'dispose'>> {
  const { locale } = options;
  renderer.toneMapping = AgXToneMapping;
  renderer.toneMappingExposure = 1.5;
  renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene();
  scene.background = new Color('#0d0f12');
  const camera = new PerspectiveCamera(30, 1, 0.05, 60);
  camera.up.set(0, 0, 1);

  const page = (name: string) => kit.picture(`${TEX}/${name}.webp`);
  const screen = (name: string) => kit.picture(`/media/grocery-case/${name}-390.webp`);
  const [grocery, trackmesh, chronobeat, nameLeft, nameRight, sketch, list, plan, suggestions, ...cards] = await Promise.all([
    page(`grocery-${locale}`), page(`trackmesh-${locale}`), page(`chronobeat-${locale}`), page('name-left'), page(`name-${locale}`),
    page('sketch'), screen('list'), screen('plan'), screen('suggestions'),
    ...CARDS.map(({ id }) => page(`card-${id}`)),
  ]);
  // Canvas labels need the app's font ready before the first frame.
  const inter = new FontFace('Inter', 'url(/media/presentation/inter/inter-latin.woff2)', { weight: '400 700' });
  await inter.load().then(face => document.fonts.add(face)).catch(() => undefined);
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
  // From the viewer's side, so things that stand up are not lit from behind only.
  const front = new DirectionalLight('#fff', 1);
  front.position.set(-2.2, -4.6, 3);
  const [back, side, leftNear, leftFar] = Array.from({ length: 4 }, () => new PointLight('#fff', 1, 0, 2));
  scene.add(key, key.target, fill, front, back!, side!, leftNear!, leftFar!);

  const parts: Partial<Record<SceneId, SceneModule>> = {
    closer: createCloser(kit),
    sketch: createSketch(kit, book.page, { sketch, list }),
    grocery: createGrocery(kit, [list, plan, suggestions]),
    trackmesh: createTrackmesh(kit, copy[locale]),
    chronobeat: createChronobeat(kit, book.page),
    click: createClick(kit, book.page, copy[locale]),
    finale: createFinale(kit, locale, cards),
  };
  const modules = scenes.flatMap((own) => {
    const module = parts[own.id];
    if (!module) return [];
    scene.add(module.group);
    return [{ scene: own, module }];
  });

  let tier = options.tier;
  let size = { width: 1, height: 1, dpr: 1 };
  const applySize = () => {
    renderer.setPixelRatio(Math.min(size.dpr, tiers[tier].dpr));
    renderer.setSize(size.width, size.height, false);
    camera.aspect = size.width / size.height;
  };
  renderer.shadowMap.enabled = true;
  const applyTier = () => {
    const { shadow } = tiers[tier];
    key.shadow.mapSize.set(shadow, shadow);
    key.shadow.map?.dispose();
    key.shadow.map = null;
    applySize();
  };
  applyTier();

  const point = new Vector3();
  const setLights = (t: number) => {
    const light = lightAt(t);
    // On the last frame the lights move to the corners, around the wall of projects.
    const wide = ramp(t, 53, 55.5);
    const near = 1 - ramp(t, 3.6, 6.5);
    key.color.set(light.key);
    // A few centimetres from the paper the light is small, low and close to the pencil.
    const [tx, ty, tz] = firstTip(t);
    key.intensity = light.keyPower * (66 + 90 * wide) * (1 - 0.88 * near);
    key.position.set(-3.6 + 3 * wide, 2.6 - wide, 4.4 + 2.1 * wide);
    key.position.lerp(point.set(tx - 1.9, ty + 1.5, tz + 0.95), near);
    key.target.position.set(tx * near, ty * near, tz * near);
    key.shadow.camera.near = 2 - 1.5 * near;
    kit.setTooth(0.4 + 1.8 * near);
    fill.color.set(light.key);
    fill.intensity = light.keyPower * (0.42 - 0.05 * near);
    front.color.set(light.key);
    front.intensity = light.keyPower * (0.62 + 0.75 * ramp(t, 25, 27) * (1 - ramp(t, 38.5, 40))) * (1 - 0.8 * near);
    for (const [lamp, color, power] of [[back!, light.right, 12], [side!, light.right, 9], [leftNear!, light.left, 9], [leftFar!, light.left, 2 + 9 * wide]] as const) {
      // On paper the interface gold turns orange; lamps lean towards yellow to look the same.
      lamp.color.set(color);
      lamp.color.g += 0.11 * Math.max(0, lamp.color.r - lamp.color.b);
      lamp.intensity = power * (1 - 0.85 * near) * (1 + 1.7 * wide) * (color === light.right ? light.rightPower : light.leftPower);
    }
    back!.position.set(0.1 + 1.1 * wide, 3.4 - 7.4 * wide, 3 - 1.5 * wide);
    side!.position.set(3.4 + 1.3 * wide, 1.2 - 0.2 * wide, 1.6 - 0.1 * wide);
    leftNear!.position.set(-4.6, -0.4, 1.5);
    leftFar!.position.set(-1.6, 3.7, 1.5);
  };

  let view: View | null = null;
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

  // Move a part in the plane parallel to the screen at its original depth.
  const placeAt = (p: { x: number; y: number }, at: Vector3) => {
    at.project(camera);
    at.x = 2 * p.x / size.width - 1;
    at.y = 1 - 2 * p.y / size.height;
    at.unproject(camera);
  };
  const update = (next: View) => {
    view = next;
    showBook(book, next.t);
    setLights(next.t);
    place(next);
    for (const { scene: own, module } of modules) module.update(next, { local: next.t - own.start, upright: camera.aspect < 1, placeAt });
  };

  // Draw every scene once while the loading text shows. Shaders compile and pictures reach the
  // graphics card now, not in the middle of the story.
  for (const { hold } of scenes) {
    if (stopped()) break;
    update({ ...startView, t: hold });
    await renderer.compileAsync(scene, camera);
    renderer.render(scene, camera);
    await new Promise((done) => setTimeout(done));
  }
  view = null;

  return {
    render(next) {
      update(next);
      renderer.render(scene, camera);
    },
    poster(name: PosterName) {
      const { camera: shot, ...places } = posters[name];
      update({ ...startView, t: name === 'name' ? 58.5 : 10 });
      for (const { module } of modules) module.group.visible = false;
      if (name === 'products') book.show('sketch', 'sketch', 1);
      for (const [id, t] of [['grocery', 20], ['trackmesh', 36.35], ['chronobeat', 45]] as const) {
        const module = parts[id]!;
        module.update({ ...startView, t }, { local: 0, upright: false });
        module.still?.();
        arrange(module.group, places[id]);
      }
      scene.add(createBackdrop(kit));
      // Teal from the left, gold from the right and behind; a quiet warm key.
      const lamps = [[leftNear!, TEAL, 16, [-4.2, -0.8, 1.6]], [side!, GOLD, 18, [4, -0.4, 1.6]], [back!, GOLD, 22, [0.9, 3.1, 3.2]], [leftFar!, TEAL, 16, [-2.6, 2.9, 2.6]]] as const;
      for (const [lamp, color, power, at] of lamps) {
        lamp.color.set(color);
        lamp.intensity = power;
        lamp.position.set(at[0], at[1], at[2]);
      }
      key.color.set('#ffe6d8');
      key.intensity = 58;
      key.position.set(-3, -0.6, 5);
      key.target.position.set(0, 0.4, 0);
      fill.intensity = 0.3;
      front.intensity = 0.8;
      camera.position.set(...shot.position);
      camera.lookAt(point.set(...shot.target));
      camera.fov = (2 * Math.atan(18 / shot.lens / Math.min(camera.aspect, 16 / 9)) * 180) / Math.PI;
      camera.updateProjectionMatrix();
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
    transfer: () => view ? parts.trackmesh!.transfer!(view, project) : null,
  };
}
