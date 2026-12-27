import { rhythmAt, type Ratio } from '../../rhythm';
import type { View } from '../../view';

// Chronobeat src/styles.css (teal) and src/viz/geometry.ts. The presentation
// uses one 4/4 bar, the Classic kit and the Rock example, without editing UI.
const size = 384;
const center = size / 2;
const turn = 2 * Math.PI;
const mint = '#7fe0bb';
const gold = '#f0be6a';
const green = '#2f7a5f';
const labels = Array.from({ length: 16 }, (_, i) => String(i + 1));
const angle = (index: number, count: number) => turn * index / count - Math.PI / 2;
const x = (radius: number, a: number) => center + radius * Math.cos(a);
const y = (radius: number, a: number) => center + radius * Math.sin(a);

type Context = CanvasRenderingContext2D;

function stroke(c: Context, color: string, width: number, ax: number, ay: number, bx: number, by: number) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  c.moveTo(ax, ay);
  c.lineTo(bx, by);
  c.stroke();
}

function disc(c: Context, cx: number, cy: number, radius: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(cx, cy, radius, 0, turn);
  c.fill();
}

// src/viz/nodeStyleKit.ts classicFill and drawNode.ts. Share the unit-size
// highlight across spheres. Scaling the context also scales its gradient.
function highlight(c: Context) {
  const shine = c.createRadialGradient(-0.35, -0.35, 0, 0, 0, 1);
  shine.addColorStop(0, '#fff');
  shine.addColorStop(0.45, '#fff0');
  return shine;
}

function sphere(c: Context, shine: CanvasGradient, cx: number, cy: number, radius: number,
  color: string, glowColor: string, glow: number, accent: boolean, start = 0, end = turn) {
  const r = radius * (1 + 0.3 * glow);
  c.save();
  c.translate(cx, cy);
  c.scale(r, r);
  c.shadowColor = glowColor;
  c.shadowBlur = 2 * (6 + 34 * glow);
  c.fillStyle = color;
  c.beginPath();
  c.arc(0, 0, 1, start, end);
  c.fill();
  c.shadowBlur = 0;
  c.globalAlpha = 0.55 + 0.45 * glow;
  c.fillStyle = shine;
  c.fill();
  c.globalAlpha = 1;
  if (accent) {
    c.fillStyle = 'rgba(255,255,255,0.3)';
    c.fill();
  }
  if (glow > 0) {
    c.globalAlpha = glow * 0.8;
    c.fillStyle = '#f0fff8';
    c.beginPath();
    c.arc(0, 0, 0.45, start, end);
    c.fill();
  }
  c.restore();
}

function label(c: Context, index: number, cx: number, cy: number, radius: number) {
  c.font = radius >= 18 ? '600 20px Inter, sans-serif' : radius >= 16 ? '600 18px Inter, sans-serif' : '600 14px Inter, sans-serif';
  c.shadowBlur = 6;
  c.shadowColor = 'rgba(0,0,0,0.6)';
  c.fillStyle = '#fff';
  c.fillText(labels[index]!, cx, cy);
  c.shadowBlur = 0;
}

// src/viz/frame.ts and polyFrame.ts, in seconds since each layer's own hit.
function flash(position: number, duration: number) {
  if (position < 0) return 0;
  const decay = Math.min((3 - Math.sqrt(5)) / 2, duration * 0.9);
  const k = Math.max(0, 1 - (position % 1) * duration / decay);
  return k * k;
}

// src/viz/circular.ts, linear.ts. Single row of four beats, no subdivisions.
function standard(c: Context, shine: CanvasGradient, line: boolean, phase: number, bpm: number) {
  const radius = center - size * 0.07 - 12;
  const hub = radius * 0.16;
  const gap = 17 + 5;
  const arcGap = Math.asin(gap / radius);
  const cell = size * 0.84 / 4;
  const left = center - 2 * cell;
  const position = phase * 4;
  const glow = flash(position, 60 / bpm);
  c.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const a = angle(i, 4);
    if (line) {
      const px = left + cell * i;
      stroke(c, '#55665f', 3, px + gap, center, px + cell - gap, center);
      stroke(c, '#3a453f', 2.5, px, center - 34, px, center - gap);
      stroke(c, '#3a453f', 2.5, px, center + gap, px, center + 34);
    } else {
      c.strokeStyle = '#55665f';
      c.lineWidth = 3;
      c.beginPath();
      c.arc(center, center, radius, a + arcGap, angle(i + 1, 4) - arcGap);
      c.stroke();
      stroke(c, '#3a453f', 2.5, x(hub, a), y(hub, a), x(radius - gap, a), y(radius - gap, a));
    }
  }
  if (line) {
    stroke(c, '#3a453f', 2.5, left + 4 * cell, center - 47.6, left + 4 * cell, center + 47.6);
  } else {
    // src/styles.css .dial-hub and beatPulse
    c.shadowColor = '#4fb894';
    c.shadowBlur = glow * 44;
    disc(c, center, center, hub + 6, green);
    c.shadowBlur = 0;
    disc(c, center, center, hub + 4, '#090805');
    disc(c, center, center, hub, '#4fb894');
    disc(c, center, center, hub - 2, '#221f18');
    disc(c, center, center, hub - 5, '#090805');
  }
  if (phase >= 0) {
    c.shadowColor = mint;
    c.shadowBlur = 24;
    const a = angle(phase, 1);
    const px = left + cell * position;
    if (line) stroke(c, '#4fb894', 5, px, center - 74.8, px, center + 74.8);
    else stroke(c, '#4fb894', 5, x(hub, a), y(hub, a), x(radius, a), y(radius, a));
    c.shadowBlur = 0;
  }
  for (let i = 0; i < 4; i++) {
    const a = angle(i, 4);
    const px = line ? left + i * cell : x(radius, a);
    const py = line ? center : y(radius, a);
    sphere(c, shine, px, py, 17, i ? green : mint, mint, i === Math.floor(position) ? glow : 0, !i);
    label(c, i, px, py, 17);
  }
}

// src/viz/polyGeometry.ts and polyrhythm.ts. The minimum nonzero gap of
// two equally spaced grids is one tick of their least common multiple.
function poly(c: Context, shine: CanvasGradient, phase: number, bpm: number, cycle: Ratio) {
  const [a, b] = cycle;
  const radius = size * 0.38;
  let divisor = a;
  let remainder = b;
  while (remainder) {
    const next = divisor % remainder;
    divisor = remainder;
    remainder = next;
  }
  const concentric = radius * turn * divisor / (a * b) < 30;
  const outerA = a >= b;
  const ra = concentric && !outerA ? radius * 0.6 : radius;
  const rb = concentric && outerA ? radius * 0.6 : radius;
  const glowA = flash(phase * a, 240 / (bpm * a));
  const glowB = flash(phase * b, 240 / (bpm * b));
  if (concentric) {
    for (let i = 0; i < divisor; i++) {
      const theta = angle(i, divisor);
      stroke(c, '#9db0a766', 1.25, x(ra, theta), y(ra, theta), x(rb, theta), y(rb, theta));
    }
  }
  for (let layer = 0; layer < 2; layer++) {
    const count = layer ? b : a;
    const r = layer ? rb : ra;
    c.strokeStyle = layer ? green : '#a8702f';
    c.lineWidth = 2.5;
    c.beginPath();
    for (let i = 0; i < count; i++) {
      const theta = angle(i, count);
      c.lineTo(x(r, theta), y(r, theta));
    }
    c.closePath();
    c.stroke();
  }
  for (let layer = 0; layer < 2; layer++) {
    const count = layer ? b : a;
    const r = layer ? rb : ra;
    const node = concentric ? 16 : 19;
    for (let i = 0; i < count; i++) {
      const theta = angle(i, count);
      const px = x(r, theta);
      const py = y(r, theta);
      const active = Math.floor(phase * count) === i;
      // polyLayerTheme's 30% darkening and 25% lightening of each accent.
      const amber = i ? '#a8854a' : '#fffeaa';
      const teal = i ? '#599d83' : '#bffffb';
      if (!concentric && i % (count / divisor) === 0) {
        if (layer) continue;
        const glow = active ? glowA : 0;
        sphere(c, shine, px, py, node, amber, amber, glow, !i, Math.PI / 2, 3 * Math.PI / 2);
        sphere(c, shine, px, py, node, teal, teal, glow, !i, -Math.PI / 2, Math.PI / 2);
        const half = node * (1 + 0.25 * glow);
        stroke(c, '#00000059', 1, px, py - half, px, py + half);
      } else {
        sphere(c, shine, px, py, node, layer ? teal : amber, layer ? mint : gold,
          active ? (layer ? glowB : glowA) : 0, !i);
      }
      label(c, i, px, py, node);
    }
  }
}

// src/viz/drumRings.ts (Triangle) and drumGeometry.ts (edgeAt/edgeGlow).
// Store Rock's hit positions and closed outlines once, in the app's draw order.
const outer = center - 8;
const unit = outer / 160;
const lanes = rhythmAt('drums', [3, 4]).map(({ steps }, index) => {
  const radius = outer * (0.36 + 0.64 * [0, 1, 4][index]! / 5);
  const color = ['#ff7b72', '#ffb45f', '#5fd0a8'][index]!;
  const outline = new Path2D();
  const hits = [];
  for (let step = 0; step < steps.length; step++) {
    if (steps[step] === '0') continue;
    const a = angle(step, 16);
    const px = x(radius, a);
    const py = y(radius, a);
    outline.lineTo(px, py);
    hits.push({ step, px, py, size: (steps[step] === '2' ? 5.5 : 4) * unit });
  }
  outline.closePath();
  return { color, outline, hits, radius };
}).reverse();

function drums(c: Context, phase: number) {
  const position = phase * 16;
  const playing = Math.floor(position);
  const rim = lanes[0]!.radius;
  let light = '';
  for (const lane of lanes) {
    for (const hit of lane.hits) {
      if (hit.step === playing) light = lane.color;
    }
  }
  c.lineJoin = 'round';
  c.lineWidth = light ? 2.5 : 1;
  c.strokeStyle = light || mint;
  c.globalAlpha = light ? 0.9 : 0.35;
  c.shadowColor = light || 'transparent';
  c.shadowBlur = light ? 24 * unit : 0;
  c.beginPath();
  c.arc(center, center, rim, 0, turn);
  c.stroke();
  c.shadowBlur = 0;
  for (let i = 0; i < 4; i++) {
    const a = angle(i, 4);
    c.globalAlpha = i ? 0.18 : 0.45;
    stroke(c, mint, 1, center, center, x(rim, a), y(rim, a));
  }
  for (const { color, outline, hits } of lanes) {
    c.globalAlpha = 0.45;
    c.strokeStyle = color;
    c.lineWidth = 1.2;
    c.stroke(outline);
    c.shadowColor = color;
    if (position >= 0) {
      let index = hits.length - 1;
      for (let i = 0; i < hits.length; i++) {
        if (hits[i]!.step <= position) index = i;
      }
      const from = hits[index]!;
      const to = hits[(index + 1) % hits.length]!;
      const since = (position - from.step + 16) % 16;
      const glow = Math.max(0.25, 1 - since / 4);
      c.shadowBlur = 30 * unit * glow;
      c.beginPath();
      c.moveTo(center, center);
      c.lineTo(from.px, from.py);
      c.lineTo(to.px, to.py);
      c.closePath();
      c.fillStyle = color;
      c.globalAlpha = 0.42 * glow;
      c.fill();
      c.globalAlpha = glow;
      c.stroke();
      stroke(c, color, 2.5 * unit, from.px, from.py, to.px, to.py);
    }
    c.globalAlpha = 1;
    for (const hit of hits) {
      const lit = hit.step === playing;
      c.shadowBlur = lit ? 30 * unit : 0;
      disc(c, hit.px, hit.py, hit.size * (lit ? 1.7 : 1), lit ? '#fff' : color);
    }
    c.shadowBlur = 0;
  }
  if (phase < 0) {
    c.fillStyle = '#f5eee0';
    c.font = '600 21px Inter, sans-serif';
    c.fillText('Rock', center, center);
  }
}

export function createDisplay(c: Context) {
  c.scale(c.canvas.width / size, c.canvas.height / size);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const shine = highlight(c);
  let lastMode: View['display'] | undefined;
  let lastPhase = -1;
  let lastBpm = 0;
  let lastA = 0;
  let lastB = 0;
  return (view: View, phase: number) => {
    const { display, cycle, bpm } = view;
    if (lastMode === display && lastPhase === phase && lastBpm === bpm &&
        (display !== 'poly' || (lastA === cycle[0] && lastB === cycle[1]))) return false;
    lastMode = display;
    lastPhase = phase;
    lastBpm = bpm;
    lastA = cycle[0];
    lastB = cycle[1];
    c.save();
    c.clearRect(0, 0, size, size);
    disc(c, center, center, center, '#141310');
    if (display === 'poly') poly(c, shine, phase, bpm, cycle);
    else if (display === 'drums') drums(c, phase);
    else standard(c, shine, display === 'line', phase, bpm);
    c.restore();
    return true;
  };
}
