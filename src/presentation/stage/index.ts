import { AgXToneMapping, Color, PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import type { Locale } from '../../types';
import type { Tier } from '../quality';
import type { Stage } from '../view';

const MAX_DPR: Record<Tier, number> = { high: 2, medium: 1.5, low: 1 };

export async function createStage(
  canvas: HTMLCanvasElement,
  options: { locale: Locale; tier: Tier; onLost(): void },
): Promise<Stage> {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = AgXToneMapping;
  const scene = new Scene();
  scene.background = new Color('#0d0f12');
  const camera = new PerspectiveCamera(30, 1, 0.1, 60);

  let tier = options.tier;
  let size = { width: 1, height: 1, dpr: 1 };
  const applySize = () => {
    renderer.setPixelRatio(Math.min(size.dpr, MAX_DPR[tier]));
    renderer.setSize(size.width, size.height, false);
    camera.aspect = size.width / size.height;
    camera.updateProjectionMatrix();
  };
  let disposed = false;
  const lost = (event: Event) => {
    event.preventDefault();
    if (!disposed) options.onLost();
  };
  canvas.addEventListener('webglcontextlost', lost);

  return {
    render() {
      renderer.render(scene, camera);
    },
    resize(width, height, dpr) {
      size = { width, height, dpr };
      applySize();
    },
    setTier(next) {
      tier = next;
      applySize();
    },
    hotspots: () => [],
    labels: () => [],
    dispose() {
      disposed = true;
      canvas.removeEventListener('webglcontextlost', lost);
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
