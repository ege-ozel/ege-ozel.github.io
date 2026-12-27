import {
  CanvasTexture, Color, DataTexture, LinearFilter, LinearMipmapLinearFilter, MeshPhysicalMaterial, MeshStandardMaterial,
  RedFormat, RepeatWrapping, RGBAFormat, SRGBColorSpace, type Texture, TextureLoader, type WebGLRenderer,
} from 'three';

/** A fixed random sequence, so every visit and every video frame gets the same paper. */
export function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let v = Math.imul(a ^ (a >>> 15), 1 | a);
    v = (v + Math.imul(v ^ (v >>> 7), 61 | v)) ^ v;
    return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
  };
}

/** Layers of smooth noise that repeat at the edges; `fx` and `fy` stretch it into grain. Values 0..1. */
export function tilingNoise(width: number, height: number, fx: number, fy: number, octaves: number, seed: number): Float32Array {
  const out = new Float32Array(width * height);
  let weight = 1;
  let total = 0;
  for (let o = 0; o < octaves; o++) {
    const gx = Math.max(1, Math.round(fx * 2 ** o));
    const gy = Math.max(1, Math.round(fy * 2 ** o));
    if (gx > width || gy > height) break;
    const random = seeded(seed + o * 101);
    const grid = Float32Array.from({ length: gx * gy }, random);
    for (let y = 0; y < height; y++) {
      const v = (y / height) * gy;
      const y0 = Math.floor(v);
      const ty = (v - y0) ** 2 * (3 - 2 * (v - y0));
      const r0 = (y0 % gy) * gx;
      const r1 = ((y0 + 1) % gy) * gx;
      for (let x = 0; x < width; x++) {
        const u = (x / width) * gx;
        const x0 = Math.floor(u);
        const tx = (u - x0) ** 2 * (3 - 2 * (u - x0));
        const c0 = x0 % gx;
        const c1 = (x0 + 1) % gx;
        const top = grid[r0 + c0]! + (grid[r0 + c1]! - grid[r0 + c0]!) * tx;
        const low = grid[r1 + c0]! + (grid[r1 + c1]! - grid[r1 + c0]!) * tx;
        out[y * width + x]! += weight * (top + (low - top) * ty);
      }
    }
    total += weight;
    weight *= 0.55;
  }
  for (let i = 0; i < out.length; i++) out[i]! /= total;
  return out;
}

function finish<T extends Texture>(texture: T, anisotropy: number): T {
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}

export interface Kit {
  /** Loads a picture from public/. */
  picture(path: string): Promise<Texture>;
  paper(ink?: Texture | null, tint?: Color): PaperMaterial;
  plain(color: string | Color, options?: { rough?: number; metal?: number; glow?: string; power?: number; coat?: number }): MeshPhysicalMaterial;
  /** How deep the paper's grain looks: strong up close, faint from afar. */
  setTooth(depth: number): void;
  paperGrain: Texture;
  woodGrain: Texture;
  dispose(): void;
}

/** Paper with something printed on it. `print` fades the ink in, 0 to 1. */
export interface PaperMaterial extends MeshStandardMaterial {
  userData: { ink: { value: Texture | null }; print: { value: number } };
}

export const PAPER = new Color().setRGB(0.85, 0.735, 0.56);

export function createKit(renderer: WebGLRenderer): Kit {
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const loader = new TextureLoader();
  const owned: { dispose(): void }[] = [];
  const own = <T extends { dispose(): void }>(thing: T): T => {
    owned.push(thing);
    return thing;
  };

  // Paper: fine tooth plus long fibres both ways, as one repeating height map.
  const N = 512;
  const tooth = tilingNoise(N, N, 40, 40, 4, 11);
  const across = tilingNoise(N, N, 9, 90, 3, 23);
  const down = tilingNoise(N, N, 90, 9, 3, 37);
  const heights = Uint8Array.from(tooth, (v, i) => 255 * Math.min(1, Math.max(0, 0.5 + (v - 0.5) * 0.9 + (across[i]! - 0.5) * 0.7 + (down[i]! - 0.5) * 0.7)));
  const paperGrain = own(finish(new DataTexture(heights, N, N, RedFormat), anisotropy));
  paperGrain.repeat.set(5, 6.5);

  const W = 1024;
  const H = 256;
  const grain = tilingNoise(W, H, 5, 60, 5, 71);
  const wood = new Uint8Array(W * H * 4);
  grain.forEach((v, i) => {
    const k = Math.min(1, Math.max(0, (v - 0.32) / 0.4));
    wood.set([17 + 19 * k, 17 + 14 * k, 18 + 11 * k, 255], i * 4);
  });
  const woodGrain = own(finish(new DataTexture(wood, W, H, RGBAFormat), anisotropy));
  woodGrain.colorSpace = SRGBColorSpace;

  const papers: MeshStandardMaterial[] = [];
  return {
    setTooth(depth) {
      for (const paper of papers) paper.bumpScale = depth;
    },
    paperGrain,
    woodGrain,
    async picture(path) {
      const texture = own(await loader.loadAsync(path));
      texture.colorSpace = SRGBColorSpace;
      texture.anisotropy = anisotropy;
      return texture;
    },
    paper(ink = null, tint = PAPER) {
      const material = own(new MeshStandardMaterial({ color: tint, roughness: 0.9, bumpMap: paperGrain, bumpScale: 1.6 })) as PaperMaterial;
      papers.push(material);
      material.userData = { ink: { value: ink }, print: { value: ink ? 1 : 0 } };
      material.onBeforeCompile = (shader) => {
        shader.uniforms.uInk = material.userData.ink;
        shader.uniforms.uPrint = material.userData.print;
        shader.uniforms.uGrain = { value: paperGrain };
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec2 vPage;')
          .replace('#include <uv_vertex>', '#include <uv_vertex>\nvPage = uv;');
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec2 vPage;\nuniform sampler2D uInk;\nuniform sampler2D uGrain;\nuniform float uPrint;')
          .replace(
            '#include <map_fragment>',
            `diffuseColor.rgb *= 0.95 + 0.10 * texture2D(uGrain, vPage * vec2(5.0, 6.5)).r;
             if (uPrint > 0.0) {
               vec4 ink = texture2D(uInk, vPage);
               diffuseColor.rgb = mix(diffuseColor.rgb, ink.rgb, ink.a * uPrint);
             }`,
          );
      };
      return material;
    },
    plain(color, { rough = 0.6, metal = 0, glow, power = 0, coat = 0 } = {}) {
      return own(
        new MeshPhysicalMaterial({
          color, roughness: rough, metalness: metal, clearcoat: coat, clearcoatRoughness: 0.25,
          ...(glow ? { emissive: new Color(glow), emissiveIntensity: power } : {}),
        }),
      );
    },
    dispose() {
      for (const thing of owned) thing.dispose();
    },
  };
}

/** A picture drawn with canvas commands, for things that change while the scene runs. */
export function canvasTexture(width: number, height: number, draw: (context: CanvasRenderingContext2D) => void): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d')!);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
