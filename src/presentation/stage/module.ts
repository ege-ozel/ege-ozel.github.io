import type { Group } from 'three';
import type { Hotspot, Label, View } from '../view';

/** Turns a point of the scene into CSS pixels of the window. */
export type Project = (x: number, y: number, z: number) => { x: number; y: number };

/**
 * One scene's things. Modules overlap while one scene hands over to the next, so each decides from
 * the time alone whether it shows.
 */
export interface SceneModule {
  group: Group;
  update(view: View, state: { local: number; upright: boolean }): void;
  /** Hides what only makes sense inside the story, for the arranged still pictures. */
  still?(): void;
  labels?(view: View, project: Project): Label[];
  hotspots?(view: View, project: Project): Hotspot[];
}
