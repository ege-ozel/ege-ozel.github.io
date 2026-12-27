import { useEffect, useMemo, useRef, useState } from 'react';
import { createDisplay } from '../presentation/stage/scenes/chronobeatDisplay';
import { rhythmAt, rhythmCues, type Display } from '../presentation/rhythm';
import { Icon } from '../components/Icon';
import { Field, Row, Tabs, words, type Props } from './common';
import { hits, levels, pattern, tempo, type Level } from './logic';

const sounds = [
  { hz: 1760, ms: 60, decay: 12 },
  { hz: 1320, ms: 60, decay: 12 },
  { hz: 900, ms: 80, decay: 18, noise: 0.25 },
  { hz: 880, ms: 90, decay: 60 },
];

function click(ctx: AudioContext, sound: number) {
  const { hz, ms, decay, noise } = sounds[sound];
  const rate = ctx.sampleRate;
  const buffer = ctx.createBuffer(1, Math.round(rate * ms / 1000), rate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    const envelope = Math.min(1, (i + 1) / Math.round(rate * .0005))
      * Math.exp(-i * 1000 / (rate * decay))
      * Math.min(1, (data.length - i - 1) / Math.round(rate * .002));
    const tone = Math.sin(2 * Math.PI * hz * i / rate);
    const hiss = (Math.random() * 2 - 1) * (noise ?? 0);
    data[i] = (tone * (1 - (noise ?? 0)) + hiss) * envelope * .9;
  }
  return buffer;
}

function drum(ctx: AudioContext, voice: string) {
  const length = voice === 'kick' ? .24 : voice === 'snare' ? .16 : .06;
  const buffer = ctx.createBuffer(1, Math.round(ctx.sampleRate * length), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    const time = i / ctx.sampleRate;
    const noise = Math.random() * 2 - 1;
    const tone = Math.sin(2 * Math.PI * (55 * time + 2 * (1 - Math.exp(-time * 45))));
    const hit = voice === 'kick' ? tone : voice === 'snare' ? .65 * noise + .35 * Math.sin(1100 * time) : noise * .45;
    data[i] = hit * Math.exp(-6 * time / length);
  }
  return buffer;
}

const rock = rhythmCues(rhythmAt('drums', [3, 4]), 0, 4);
const voices = ['kick', 'snare', 'hat'];
type Clock = { start: number; duration: number; rate: number };

function Visualiser({ display, rows, bpm, beats, clock, audio, playing }: {
  playing: boolean; display: Display; rows: Level[][]; bpm: number; beats: number;
  clock: React.RefObject<Clock | null>; audio: React.RefObject<AudioContext | null>;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const painter = useRef<ReturnType<typeof createDisplay> | null>(null);
  useEffect(() => {
    const ctx = canvas.current!.getContext('2d')!;
    painter.current ??= createDisplay(ctx);
    const paint = painter.current;
    const cycle = [rows[0].length, rows[1]?.length ?? 4] as const;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let stopped = false;
    const draw = () => {
      const bar = clock.current;
      const now = audio.current?.currentTime ?? 0;
      const phase = bar && now >= bar.start && !motion.matches ? (now - bar.start) / bar.duration % 1 : -1;
      paint({ display, cycle, bpm: bar?.rate ?? bpm }, phase, rows, beats);
      if (bar && !motion.matches) frame = requestAnimationFrame(draw);
    };
    const updateMotion = () => {
      cancelAnimationFrame(frame);
      if (playing) frame = requestAnimationFrame(draw);
      else draw();
    };
    updateMotion();
    motion.addEventListener('change', updateMotion);
    void document.fonts.load('600 20px Inter').then(() => {
      if (!stopped && !clock.current) {
        ctx.reset();
        painter.current = createDisplay(ctx);
        painter.current({ display, cycle, bpm }, -1, rows, beats);
      }
    });
    return () => {
      stopped = true;
      motion.removeEventListener('change', updateMotion);
      cancelAnimationFrame(frame);
    };
  }, [display, rows, bpm, beats, clock, audio, playing]);
  return <canvas ref={canvas} width={768} height={768} aria-hidden="true" />;
}

export function Chronobeat({ locale }: Props) {
  const t = words(locale);
  const [tab, setTab] = useState(0);
  const [bpm, setBpm] = useState(120);
  const [unit, setUnit] = useState(4);
  const [division, setDivision] = useState(1);
  const [swing, setSwing] = useState(50);
  const [off, setOff] = useState<number[]>([]);
  const [rows, setRows] = useState([pattern(4), pattern(3), pattern(4)]);
  const [sound, setSound] = useState([0, 1]);
  const [volume, setVolume] = useState(80);
  const [gains, setGains] = useState([100, 60, 100]);
  const [standard, setStandard] = useState<Display>('circle');
  const [target, setTarget] = useState(0);
  const [loops, setLoops] = useState(1);
  const [silent, setSilent] = useState(false);
  const [speed, setSpeed] = useState(false);
  const [practice, setPractice] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [bar, setBar] = useState(0);
  const [rate, setRate] = useState(120);
  const [active, setActive] = useState<number[]>([]);
  const [error, setError] = useState(false);
  const taps = useRef<number[]>([]);
  const audio = useRef<AudioContext | null>(null);
  const clock = useRef<Clock | null>(null);
  const [display, setDisplay] = useState<Display>('circle');
  const poly = display === 'poly';
  const drums = display === 'drums';
  const visible = useMemo(() => poly ? rows.slice(1) : rows.slice(0, 1), [poly, rows]);
  const compound = unit === 8 && rows[0].length > 3 && rows[0].length % 3 === 0;
  const names = [t('Accent', 'Vurgulu'), t('Medium', 'Orta'), t('Normal', 'Normal'), t('Mute', 'Sessiz')];
  const soundNames = [t('Click (high)', 'Tık (yüksek)'), t('Click', 'Tık'), t('Woodblock', 'Tahta blok'), t('Beep', 'Bip')];

  useEffect(() => () => { void audio.current?.close(); }, []);
  useEffect(() => {
    const ctx = audio.current;
    if (!playing || !ctx) return;
    const buffers = drums ? voices.map(voice => drum(ctx, voice)) : sound.map(id => click(ctx, id));
    const events = drums ? rock.map(({ at, sound, gain }) => ({
      at: at / 4, gain, layer: voices.indexOf(sound), index: at, high: false,
    })) : hits(visible, compound ? 1 : division, swing, off, gains);
    const pending = new Set<AudioBufferSourceNode>();
    const start = ctx.currentTime + .05;
    let cycle = start;
    const beats = poly || drums ? 4 : rows[0].length / (compound ? 3 : 1);
    clock.current = { start, duration: 60 / bpm * beats, rate: bpm };
    let count = 0;
    let cursor = 0;
    let end = Infinity;
    const queue: { time: number; row: number; index: number; bar: number }[] = [];
    let nextBar: Clock | null = null;
    const schedule = () => {
      const now = ctx.currentTime;
      if (nextBar && now >= nextBar.start) {
        clock.current = nextBar;
        nextBar = null;
      }
      while (cycle < now + .1 && cycle < end) {
        const rate = speed && bpm < 140 ? Math.min(140, bpm + Math.floor(count / 4) * 2) : bpm;
        const duration = 60 / rate * beats;
        if (now >= cycle && clock.current?.start !== cycle) clock.current = { start: cycle, duration, rate };
        const event = events[cursor];
        const time = cycle + event.at * duration;
        if (time >= now + .1) break;
        if (time < now - .1 && !speed && !target && now - cycle >= duration) {
          const missed = Math.floor((now - cycle) / duration);
          cycle += missed * duration;
          count += missed;
          cursor = 0;
          continue;
        }
        if (time >= now && (!practice || time < start + practice)) {
          queue.push({ time, row: event.layer, index: event.index, bar: count + 1 });
          if (event.gain && !(silent && count % 4 === 3)) {
            const source = ctx.createBufferSource();
            source.buffer = buffers[drums ? event.layer : event.high ? 0 : 1];
            const gain = ctx.createGain();
            gain.gain.value = event.gain * volume / 100;
            source.connect(gain).connect(ctx.destination);
            source.start(time);
            pending.add(source);
            source.onended = () => { pending.delete(source); gain.disconnect(); };
          }
        }
        if (++cursor === events.length) {
          count++;
          cursor = 0;
          cycle += duration;
          const nextRate = speed && bpm < 140 ? Math.min(140, bpm + Math.floor(count / 4) * 2) : bpm;
          if (nextRate !== rate) nextBar = { start: cycle, duration: 60 / nextRate * beats, rate: nextRate };
          if (target && loops && count >= target * loops) end = cycle;
        }
      }
      if (now >= end || (practice && now >= start + practice)) setPlaying(false);
      while (queue.length && queue[0].time <= now) {
        const event = queue.shift()!;
        setBar(event.bar);
        setRate(clock.current?.rate ?? bpm);
        setActive(old => old.map((value, i) => i === event.row ? event.index : value));
      }
    };
    setRate(bpm);
    setActive([-1, -1]);
    setBar(0);
    schedule();
    const timer = window.setInterval(schedule, 25);
    return () => {
      clock.current = null;
      clearInterval(timer);
      pending.forEach(source => source.stop());
    };
  }, [playing, bpm, rows, sound, division, swing, off, volume, display, target, loops, speed, silent, practice, gains, compound]);

  function edit(row: number, next: Level[]) {
    setRows(rows.map((old, i) => i === row ? next : old));
  }
  function select(index: number) {
    setTab(index);
    if (index <= 2) setDisplay(index === 2 ? 'poly' : standard);
    if (index === 1 && division === 1) setDivision(2);
  }
  const modes: Display[] = ['circle', 'line', 'poly', 'drums'];
  return <>
    <div className="chrono-head">
      <strong>Chronobeat</strong>
      <Tabs labels={[t('Circle', 'Daire'), t('Line', 'Çizgi'), 'Poly', t('Drums', 'Davul')]}
        active={modes.indexOf(display)} choose={index => {
          setDisplay(modes[index]);
          if (index < 2) setStandard(modes[index]);
          setTab(index === 2 ? 2 : 0);
        }} />
    </div>
    <div className="chrono-stage">
      <Visualiser playing={playing} display={display} rows={visible} bpm={bpm} beats={poly || drums ? 4 : rows[0].length / (compound ? 3 : 1)}
        clock={clock} audio={audio} />
      <div className="chrono-deck">
        <p>{t('Bar', 'Ölçü')} {bar} · {drums ? 'Rock' : poly ? visible.map(row => row.length).join(' : ') : rows[0].length + '/' + unit}</p>
        <div className="chrono-knob" aria-hidden="true"><strong>{playing && speed ? rate : bpm}</strong>BPM</div>
        <Row>
          <Field label="BPM" min={20} max={400} value={bpm} change={setBpm} />
          <button className="btn" onClick={() => {
            const result = tempo(taps.current, performance.now());
            taps.current = result.recent;
            if (result.bpm) setBpm(result.bpm);
          }}>{t('Tap tempo', 'Tempo tut')}</button>
          <button className="btn btn--primary" onClick={async () => {
            if (playing) return setPlaying(false);
            try {
              audio.current ??= new AudioContext();
              await audio.current.resume();
              setPlaying(true);
            } catch { setError(true); }
          }}><Icon name={playing ? 'pause' : 'play'} />{playing ? t('Stop', 'Durdur') : t('Start', 'Başlat')}</button>
        </Row>
      </div>
    </div>
    <Tabs labels={[t('Beat', 'Vuruş'), t('Subdivisions', 'Alt bölümler'), t('Polyrhythm', 'Poliritim'),
      t('Sound', 'Ses'), t('Practice', 'Pratik')]} active={tab} choose={select} />
    {error && <p role="alert">{t('Audio unavailable', 'Ses kullanılamıyor')}</p>}
    {tab === 0 && !drums && <Row>
      <Field label={t('Beats per bar', 'Ölçüdeki vuruş')} min={1} max={16} value={rows[0].length}
        change={n => { edit(0, pattern(n)); setOff([]); }} />
      <Field label={t('Beat unit', 'Vuruş birimi')} min={2} max={16} value={unit} options={[2, 4, 8, 16]}
        change={n => { setUnit(n); setOff([]); }} />
      <button className="btn" onClick={() => {
        const next = standard === 'circle' ? 'line' : 'circle';
        setStandard(next);
        setDisplay(next);
      }}>
        {standard === 'circle' ? t('Linear view', 'Doğrusal görünüm') : t('Circular view', 'Dairesel görünüm')}
      </button>
    </Row>}
    {tab === 1 && compound && <p>{t('Three pulses per beat in compound time.', 'Bileşik ölçüde vuruş başına üç tık.')}</p>}
    {tab === 1 && !compound && <Row>
      <Field label={t('Clicks per beat', 'Vuruş başına tık')} min={1} max={8} options={[1, 2, 3, 4, 8]}
        value={division} change={n => { setDivision(n); setOff([]); }} />
      <Field label="Swing %" min={50} max={75} value={swing} change={setSwing} disabled={division !== 2 && division !== 4} />
    </Row>}
    {tab === 2 && <Row>{visible.map((row, i) => <Field key={i} label={i ? 'B' : 'A'} min={2} max={16}
      value={row.length} change={n => edit(i + 1, pattern(n))} />)}</Row>}
    {tab === 3 && <Row>
      {!drums && sound.map((id, i) => <label key={i}>{poly ? (i ? 'B' : 'A') : i ? names[2] : names[0]}
        <select value={id} onChange={e => setSound(sound.map((old, j) => j === i ? +e.target.value : old))}>
          {soundNames.map((name, j) => <option key={j} value={j}>{name}</option>)}
        </select>
      </label>)}
      <Field label={t('Volume %', 'Ses %')} min={0} max={100} value={volume} change={setVolume} />
      {!poly && !drums && gains.map((value, i) => <Field key={i} label={names[i] + ' %'} min={0} max={100}
        value={value} change={n => setGains(gains.map((old, j) => i === j ? n : old))} />)}
    </Row>}
    {tab === 4 && <>
      <Row>
        <Field label={t('Target bars', 'Hedef ölçü')} min={0} max={999} value={target} change={setTarget} />
        <Field label={t('Loops', 'Tekrar')} min={0} max={8} options={[1, 2, 4, 8, 0]} value={loops} change={setLoops} disabled={!target} />
        <Field label={t('Practice seconds', 'Pratik süresi (sn)')} min={0} max={10800} value={practice} change={setPractice} />
      </Row>
      <p className="demo-note">{t('0 = unlimited', '0 = sınırsız')}</p>
      <div className="demo-nav">
        <button aria-pressed={silent} onClick={() => setSilent(!silent)}>{t('Silent bars · 3 + 1', 'Sessiz ölçüler · 3 + 1')}</button>
        <button aria-pressed={speed} onClick={() => setSpeed(!speed)}>{t('Speed · +2 every 4 bars to 140', 'Hız · 140’a kadar 4 ölçüde +2')}</button>
      </div>
    </>}
    {drums ? <p className="chrono-kit">{t('Kick', 'Bas davul')} · {t('Snare', 'Trampet')} · Hi-hat</p> : <>
    <p className="demo-note">{t('Tap a beat to change its level.', 'Vuruş düzeyini değiştirmek için dokunun.')}</p>
    {visible.map((row, layer) => <div key={layer} className={'trial-row chrono-levels layer-' + layer}>
      {row.map((level, i) => <button key={i} className={'btn disc' + (playing && active[layer] === i ? ' pulse' : '')}
        aria-label={(poly ? (layer ? 'B ' : 'A ') : '') + (i + 1) + ' · ' + names[levels.indexOf(level)]}
        onClick={() => edit(poly ? layer + 1 : 0, row.map((old, j) => i === j ? levels[(levels.indexOf(old) + 3) % 4] : old))}>
        {i + 1} {['●', '◐', '○', '×'][levels.indexOf(level)]}
      </button>)}
    </div>)}
    </>}
    {tab === 1 && !compound && division > 1 && <div className="demo-nav">
      {rows[0].map((_, i) => Array.from({ length: division - 1 }, (_, j) => {
        const k = i * division + j + 1;
        return <button key={k} aria-pressed={!off.includes(k)}
          onClick={() => setOff(off.includes(k) ? off.filter(n => n !== k) : [...off, k])}>{i + 1}.{j + 2}</button>;
      }))}
    </div>}
  </>;
}
