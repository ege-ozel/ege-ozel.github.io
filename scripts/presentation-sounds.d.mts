export function mixTrack(options: {
  cues: readonly { at: number; sound: string }[];
  sounds: Record<string, { url: string; gain: number }>;
  duration: number;
  output: string;
}): Promise<void>;
