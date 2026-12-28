/**
 * Where things are printed, in the pixels of a 1360 × 1760 page. The asset script draws with these
 * numbers and the scenes place the pencil, the phone and the links with them.
 */
export const PAGE_PX = { w: 1360, h: 1760 };
/** The drawn phone; the real screen appears inside the same outline. */
export const PHONE_PX = { x: 330, y: 150, w: 700, h: 1460, r: 62 };
/** The links on the last right-hand page. */
export const NAME_LINKS_PX = { x: 130, top: 800, w: 1100, row: 124 };

/** The cards on the last frame: x, y, height above the desk, turn in degrees, width (in 10 cm). */
export const CARDS = [
  { id: 'concept-site', x: -2.78, y: 1.62, z: 0.34, turn: 6, w: 1.1 },
  { id: 'trackmesh', x: -1.02, y: 1.72, z: 0.28, turn: -3, w: 1.18 },
  { id: 'metronome', x: 0.62, y: 1.74, z: 0.4, turn: 3, w: 1.14 },
  { id: 'wsm', x: 2.16, y: 1.66, z: 0.28, turn: -5, w: 1.18 },
  { id: 'trackmesh-film', x: 2.86, y: 0.46, z: 0.44, turn: 4, w: 1.16 },
  { id: 'woodcraft', x: 2.84, y: -0.62, z: 0.26, turn: -4, w: 1.14 },
  { id: 'interval-timer', x: 2.16, y: -1.7, z: 0.4, turn: 5, w: 1.14 },
  { id: 'desktuk', x: 0.52, y: -1.72, z: 0.28, turn: -3, w: 1.14 },
  { id: 'pdf-reader', x: -1.06, y: -1.7, z: 0.42, turn: 4, w: 1.1 },
  { id: 'voice-type', x: -2.62, y: -1.62, z: 0.28, turn: -6, w: 1.1 },
  { id: 'grocery', x: -2.62, y: 0.02, z: 0.4, turn: 5, w: 0.8 },
] as const;
