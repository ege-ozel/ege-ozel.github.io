import type { Group, Vector3 } from 'three';
import type { Point, Transfer } from '../share';
import type { Hotspot, Label, View } from '../view';

/** Turns a point of the scene into CSS pixels of the window. */
export type Project = (x: number, y: number, z: number) => { x: number; y: number };

/**
 * One scene's things. Modules overlap while one scene hands over to the next, so each decides from
 * the time alone whether it shows.
 */
export interface SceneModule {
  group: Group;
  update(view: View, state: { local: number; upright: boolean; placeAt?: (point: Point, at: Vector3) => void }): void;
  transfer?(view: View, project: Project): Transfer | null;
  /** Hides what only makes sense inside the story, for the arranged still pictures. */
  still?(): void;
  labels?(view: View, project: Project): Label[];
  hotspots?(view: View, project: Project): Hotspot[];
}
