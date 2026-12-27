import { useRef, useState } from 'react';
import { Row, Tabs, words, type Props } from './common';
import { searchFiles } from './logic';

const files = ['Bass.wav', 'Neon Forest.als', 'Take.wav', 'Bass Notes.pdf', 'Studio Bass.wav'];

export function DeskTuk({ locale }: Props) {
  const t = words(locale);
  const [tab, setTab] = useState(0);
  const [circles, setCircles] = useState([t('Music', 'Müzik'), t('Apps', 'Uygulama')]);
  const [owners, setOwners] = useState([0, 0, 0, -1, -1]);
  const [circle, setCircle] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const selectedCircle = useRef<HTMLButtonElement>(null);
  const [locked, setLocked] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const [opened, setOpened] = useState('');
  const [grid, setGrid] = useState(4);
  const [positions, setPositions] = useState([0, 1]);
  const [name, setName] = useState('');
  const [group, setGroup] = useState('');
  const [groups, setGroups] = useState<string[]>([]);
  const [assignment, setAssignment] = useState<string[]>([]);
  const [folder, setFolder] = useState('');
  const [edge, setEdge] = useState(0);
  const labels = [t('Circles', 'Çemberler'), t('Panel search', 'Panelde ara'), t('Organize', 'Düzenle'), t('Grid', 'Izgara')];
  const recent = t('Recent', 'Son kullanılanlar');
  const results = searchFiles(files.filter((_, i) => tab === 1 || (owners[i] === circle && (assignment[i] ?? '') === folder)), query, locale);
  const selected = results[index];
  function clear() {
    setQuery('');
    setIndex(0);
    setOpened('');
  }
  function choose(next: number) {
    setCircle(next);
    setExpanded(false);
    setFolder('');
    clear();
  }
  function closeCircle() {
    setExpanded(false);
    selectedCircle.current?.focus();
  }
  function move(file: string, destination: number) {
    setOwners(owners.map((old, i) => i === files.indexOf(file) ? destination : old));
    setAssignment(files.map((_, i) => i === files.indexOf(file) ? '' : assignment[i] ?? ''));
    clear();
  }
  return <>
    <div className="desk-title"><img src="/media/demos/desktuk.png" alt="" width="32" height="32" />DeskTuk</div>
    <Tabs labels={labels} active={tab} choose={next => {
      setTab(next);
      choose(next === 2 ? -1 : 0);
    }} />
    <div className="demo-nav">
      <button aria-pressed={locked} onClick={() => setLocked(!locked)}>{t('Lock', 'Kilitle')}</button>
      <button aria-pressed={!hidden} disabled={locked} onClick={() => setHidden(!hidden)}>{t('Show circles', 'Çemberleri göster')}</button>
    </div>
    {tab === 0 && (locked || hidden) && <p>{t('Search all files from the panel.', 'Panelden tüm dosyalarda arayın.')}</p>}
    {(tab === 0 && !locked && !hidden || tab === 2) && <div className="desk-circles">
      {[...circles, recent].map((label, i) => {
        const id = i === circles.length ? -1 : i;
        const count = owners.filter(owner => owner === id).length;
        return <button className="btn disc" key={id} aria-pressed={circle === id}
          ref={circle === id ? selectedCircle : null}
          aria-expanded={tab === 0 ? expanded && circle === id : undefined}
          title={label}
          onPointerEnter={e => {
            if (tab === 0 && e.pointerType === 'mouse' && matchMedia('(hover: hover)').matches) {
              if (circle !== id) choose(id);
              setExpanded(true);
            }
          }}
          onClick={() => {
            if (circle !== id) choose(id);
            setExpanded(tab === 0);
          }}><span>{label}</span><small>{count}</small></button>;
      })}
    </div>}
    {tab === 2 && <>
      <Row>
        <label>{t('Circle name', 'Çember adı')}<input type="text" value={name} onChange={e => setName(e.target.value)} /></label>
        <button className="btn" disabled={!name.trim() || circles.includes(name.trim())} onClick={() => {
          setCircles([...circles, name.trim()]);
          setPositions([...positions, circles.length]);
          setName('');
          choose(circles.length);
        }}>{t('New circle', 'Yeni çember')}</button>
      </Row>
      {circle >= 0 && <Row>
        <label>{t('Group name', 'Grup adı')}<input type="text" value={group} onChange={e => setGroup(e.target.value)} /></label>
        <button className="btn" disabled={!group.trim() || groups.includes(group.trim())} onClick={() => {
          setGroups([...groups, group.trim()]);
          setGroup('');
        }}>{t('New group', 'Yeni grup')}</button>
      </Row>}
      {files.map((file, i) => <Row key={file}>
        <label>{file}<select value={owners[i]} onChange={e => move(file, +e.target.value)}>
          <option value={-1}>{recent}</option>
          {circles.map((label, j) => <option key={j} value={j}>{label}</option>)}
        </select></label>
        {owners[i] >= 0 && groups.length > 0 && <label>{t('Group', 'Grup')}<select value={assignment[i] ?? ''}
          onChange={e => setAssignment(files.map((_, j) => j === i ? e.target.value : assignment[j] ?? ''))}>
          <option value="">—</option>{groups.map(label => <option key={label}>{label}</option>)}
        </select></label>}
      </Row>)}
    </>}
    {tab === 3 && <>
      <Row>
        <label>{labels[3]}<select value={grid} onChange={e => setGrid(+e.target.value)}>
          <option value={0}>{t('Off', 'Kapalı')}</option>
          {[2, 3, 4, 6, 8].map(n => <option key={n} value={n}>{n}×{n}</option>)}
        </select></label>
        <button className="btn" disabled={!grid} onClick={() => setPositions(positions.map((pos, i) => i < grid * grid ? i : pos))}>
          {t('Align now', 'Şimdi hizala')}
        </button>
        <label>{t('Panel edge', 'Panel kenarı')}<select value={edge} onChange={e => setEdge(+e.target.value)}>
          {[t('Top', 'Üst'), t('Right', 'Sağ'), t('Bottom', 'Alt'), t('Left', 'Sol')].map((label, i) => <option key={i} value={i}>{label}</option>)}
        </select></label>
      </Row>
      {grid > 0 && <div className="tile" style={{ display: 'grid', gridTemplateColumns: 'repeat(' + grid + ', minmax(0, 1fr))', gap: 4 }}>
        {Array.from({ length: grid * grid }, (_, i) => <span key={i} style={{ minHeight: 30, border: '1px solid var(--line)' }}>
          {positions.includes(i) ? circles[positions.indexOf(i)] : ''}
        </span>)}
      </div>}
      {grid > 0 && circles.map((label, i) => <label key={i}>{label}
        <select value={positions[i]} onChange={e => setPositions(positions.map((pos, j) =>
          j === i ? +e.target.value : pos === +e.target.value ? positions[i] : pos))}>
          {Array.from({ length: grid * grid }, (_, n) => <option key={n} value={n}>{n + 1}</option>)}
        </select>
      </label>)}
    </>}
    {(tab === 1 || tab === 0 && !locked && !hidden) && <>
      {tab === 0 && circle >= 0 && groups.length > 0 && <Tabs labels={[t('Back', 'Geri'), ...groups]}
        active={groups.indexOf(folder) + 1} choose={i => { setFolder(groups[i - 1] ?? ''); clear(); }} />}
      <label>{t('Search files', 'Dosya ara')}<input type="search" value={query} onChange={e => {
        setQuery(e.target.value);
        setIndex(0);
        setOpened('');
      }} onKeyDown={e => {
        if (e.key === 'Escape') clear();
        if (e.key === 'Enter' && selected) setOpened(selected);
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          setIndex(Math.max(0, Math.min(results.length - 1, index + (e.key === 'ArrowDown' ? 1 : -1))));
        }
      }} /></label>
      <div onKeyDown={e => {
        if (e.key === 'Escape' && expanded) closeCircle();
      }} className={tab === 0 && expanded ? 'desk-ring' : 'demo-nav desk-files'}>
        {tab === 0 && expanded && <button className="desk-hub" onClick={closeCircle}
          aria-label={t('Close circle', 'Çemberi kapat')}>{circles[circle] ?? recent}</button>}
        {results.map((file, i) => <button key={file} aria-pressed={i === index}
          style={tab === 0 && expanded ? {
            left: 50 + 32 * Math.sin(i * Math.PI * 2 / results.length) + '%',
            top: 50 - 32 * Math.cos(i * Math.PI * 2 / results.length) + '%',
          } : undefined}
          onClick={() => { setIndex(i); setOpened(file); }}>
          <span className={file.endsWith('.wav') ? 'desk-audio' : 'desk-doc'} aria-hidden="true">
            {file.endsWith('.wav') ? '♫' : file.split('.').pop()?.toUpperCase()}
          </span>{file}
        </button>)}
      </div>
      {!results.length && <p>{t('No files', 'Dosya yok')}</p>}
      <p role="status">{opened && t('Opened in the default app', 'Varsayılan uygulamada açıldı') + ' · ' + opened}</p>
    </>}
  </>;
}
