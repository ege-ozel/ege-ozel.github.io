import { useEffect, useRef, useState } from 'react';
import { Field, Row, Tabs, words, type Props } from './common';
import { nextPhase, type Phase } from './logic';

type Preset = { work: number; rest: number; loops: number };
const initial = { work: 10, rest: 10, loops: 4 };
const defaults = [
  { name: 'Pomodoro', work: 25, rest: 5, loops: 4 },
  { name: 'Short Focus', work: 15, rest: 3, loops: 6 },
  { name: 'Deep Work', work: 50, rest: 10, loops: 2 },
];

export function IntervalTimer({ locale }: Props) {
  const t = words(locale);
  const [tab, setTab] = useState(0);
  const [preset, setPreset] = useState(initial);
  const [saved, setSaved] = useState<(Preset & { source: number; alarm: number[] })[]>([]);
  const [single, setSingle] = useState(false);
  const [phase, setPhase] = useState<Phase>('work');
  const [loop, setLoop] = useState(1);
  const [remaining, setRemaining] = useState<number>();
  const [running, setRunning] = useState(false);
  const [alarm, setAlarm] = useState([5, 5, 5]);
  const [source, setSource] = useState(0);
  const [fallback, setFallback] = useState(false);
  const [ring, setRing] = useState<{ seconds: number }>();
  const audio = useRef<AudioContext | null>(null);
  const deadline = useRef(0);
  const { work, rest, loops } = preset;
  const started = remaining !== undefined && phase !== 'done';
  const labels = [t('Intervals', 'Aralıklar'), t('Timer', 'Zamanlayıcı'), t('Presets', 'Hazır ayarlar'),
    t('Alarms', 'Alarmlar'), t('Mini window', 'Mini pencere')];
  const phases = [t('Work', 'Çalışma'), t('Break', 'Mola'), labels[1]];
  const sources = [t('Local file', 'Yerel dosya'), 'YouTube', 'Spotify'];

  useEffect(() => () => { void audio.current?.close(); }, []);
  useEffect(() => {
    if (!ring || !audio.current) return;
    const ctx = audio.current;
    const tone = ctx.createOscillator();
    const gain = ctx.createGain();
    gain.gain.value = .06;
    tone.connect(gain).connect(ctx.destination);
    tone.start();
    tone.stop(ctx.currentTime + ring.seconds);
    tone.onended = () => setRing(undefined);
    return () => { tone.onended = null; tone.stop(); tone.disconnect(); gain.disconnect(); };
  }, [ring]);
  useEffect(() => {
    if (!running) return;
    const tick = () => {
      const now = Date.now();
      const left = Math.max(0, deadline.current - now);
      setRemaining(left);
      if (left) return;
      const next = nextPhase(phase, loop, loops, single);
      setRing({ seconds: alarm[single ? 2 : phase === 'work' ? 0 : 1] });
      setLoop(next.loop);
      setPhase(next.phase);
      if (next.phase === 'done') setRunning(false);
      else {
        const duration = (next.phase === 'work' ? work : rest) * 1000;
        deadline.current = now + duration;
        setRemaining(duration);
      }
    };
    const id = window.setInterval(tick, 200);
    return () => clearInterval(id);
  }, [running, phase, loop, loops, work, rest, alarm, single]);

  function reset() {
    setRunning(false);
    setRemaining(undefined);
    setPhase('work');
    setLoop(1);
    setRing(undefined);
  }
  function select(index: number) {
    if (index < 2 && single !== (index === 1)) {
      reset();
      setSingle(index === 1);
    }
    setTab(index);
  }
  function start() {
    if (running) {
      setRemaining(Math.max(0, deadline.current - Date.now()));
      setRunning(false);
      void audio.current?.suspend();
      return;
    }
    if (!started) reset();
    if (typeof AudioContext !== 'undefined') {
      audio.current ??= new AudioContext();
      void audio.current.resume();
    }
    const ms = started ? remaining : work * 1000;
    deadline.current = Date.now() + ms;
    setRemaining(ms);
    setRunning(true);
  }
  const duration = (phase === 'break' ? rest : work) * 1000;
  const seconds = Math.ceil((remaining ?? duration) / 1000);
  const progress = phase === 'done' ? 0 : (remaining ?? duration) / duration;
  const status = phase === 'done' ? t('Complete', 'Tamamlandı') : single ? labels[1] :
    phases[phase === 'work' ? 0 : 1] + ' · ' + loop + '/' + loops;
  return <>
    <strong className="timer-title">Interval Timer</strong>
    <Tabs labels={labels} active={tab} choose={select} />
    <div className="timer-panel">
    {tab < 2 && <>
      <p className="demo-note">{t('Demo limit: 10 seconds per phase.', 'Demo sınırı: Aşama başına 10 saniye.')}</p>
      <Row>
        <Field label={(single ? labels[1] : phases[0]) + ' (s)'} value={work} min={1} max={10} disabled={started}
          change={work => { reset(); setPreset({ ...preset, work }); }} />
        {!single && <>
          <Field label={phases[1] + ' (s)'} value={rest} min={0} max={10} disabled={started}
            change={rest => setPreset({ ...preset, rest })} />
          <Field label={t('Loops', 'Tekrar')} value={loops} min={1} max={99} disabled={started}
            change={loops => setPreset({ ...preset, loops })} />
        </>}
      </Row>
    </>}
    {tab === 2 && <>
      <Row>{defaults.map(item => <button className="btn" key={item.name} onClick={() => {
        reset();
        setPreset({ ...initial, loops: item.loops });
        select(0);
      }}>{item.name} · {item.work}/{item.rest} {t('min', 'dk')} × {item.loops}</button>)}</Row>
      <p className="demo-note">{t('Demo limit: 10 seconds per phase.', 'Demo sınırı: Aşama başına 10 saniye.')}</p>
      <Row><button className="btn" disabled={saved.length >= 20} onClick={() => setSaved([...saved, { ...preset, source, alarm }])}>
        {t('Save preset', 'Ayarı kaydet')} · {saved.length}/20
      </button></Row>
      {saved.map((item, i) => <Row key={i}>
        <button className="btn" onClick={() => { reset(); setPreset(item); setSource(item.source); setAlarm(item.alarm); select(0); }}>
          {item.work}s / {item.rest}s × {item.loops}
        </button>
        <button className="btn" onClick={() => setSaved(saved.filter((_, j) => i !== j))}>{t('Delete', 'Sil')}</button>
      </Row>)}
    </>}
    {tab === 3 && <>
      <Tabs labels={sources} active={source} choose={setSource} />
      <p className="demo-note">{t('Sample tone for every source. Playback stays in this page.', 'Her kaynak için örnek ses. Ses bu sayfada çalınır.')}</p>
      {source !== 0 && <label><span><input type="checkbox" checked={fallback} onChange={e => setFallback(e.target.checked)} />
        {t('Simulate source failure', 'Kaynak hatasını simüle et')}</span></label>}
      <Row>{phases.map((label, i) => <Field key={i} label={label + ' (s)'} value={alarm[i]} min={1} max={Number.MAX_SAFE_INTEGER}
        change={n => setAlarm(alarm.map((old, j) => j === i ? n : old))} />)}</Row>
    </>}
    <div className="timer-face" data-phase={phase}>
      <svg aria-hidden="true" viewBox="0 0 240 240">
        <circle cx="120" cy="120" r="112" />
        <circle cx="120" cy="120" r="112" pathLength="1" strokeDasharray="1" strokeDashoffset={1 - progress} />
      </svg>
      <span role="status">{status}</span>
      <output aria-live="off">00:{String(seconds).padStart(2, '0')}</output>
      <span>{running ? t('Running', 'Çalışıyor') : started ? t('Paused', 'Duraklatıldı') : phase === 'done' ? '' : t('Ready', 'Hazır')}</span>
    </div>
    <Row>
      <button className="btn btn--primary" onClick={start}>{running ? t('Pause', 'Duraklat') :
        started ? t('Continue', 'Devam et') : t('Start', 'Başlat')}</button>
      <button className="btn" onClick={reset}>{t('Reset', 'Sıfırla')}</button>
      {ring && <button className="btn" onClick={() => setRing(undefined)}>{t('Stop alarm', 'Alarmı durdur')} · {sources[fallback ? 0 : source]}</button>}
    </Row>
    </div>
  </>;
}
