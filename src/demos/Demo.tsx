import './apps.css';
import { TrackMesh } from './TrackMesh';
import { Chronobeat } from './Chronobeat';
import { IntervalTimer } from './IntervalTimer';
import { DeskTuk } from './DeskTuk';
import { Sessions, Voice, Reader, Woodcraft, Concept } from './More';
import { words, type Props } from './common';

const demos: Record<string, React.ComponentType<Props>> = {
  trackmesh: TrackMesh,
  metronome: Chronobeat,
  'interval-timer': IntervalTimer,
  desktuk: DeskTuk,
  wsm: Sessions,
  'voice-type': Voice,
  'pdf-reader': Reader,
  woodcraft: Woodcraft,
  'mert-ozkan': Concept,
};

export default function Demo({ id, locale }: Props & { id: string }) {
  const Content = demos[id];
  const t = words(locale);
  return <div className={`trial-body demo-${id}`}>
    <p className="demo-note">{t('Demo with sample data', 'Örnek verilerle demo')}</p>
    <Content locale={locale} />
  </div>;
}
