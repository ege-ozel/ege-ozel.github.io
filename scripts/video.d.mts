export function clipArgs(options: { input: string; output: string; start: number; duration: number; width: number }): string[];
export function posterArgs(options: { input: string; output: string; at: number }): string[];
export function gifArgs(options: { input: string; output: string; width: number; fps: number }): string[];
export function frameArgs(options: {
  pattern: string;
  fps: number;
  audio?: string;
  output: string;
  width: number;
  rate?: number;
  bitrate?: number;
}): string[];
