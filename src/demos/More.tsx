import { useState } from 'react';
import { Row, Tabs, words, type Props } from './common';

export function Sessions({ locale }: Props) {
  const t = words(locale);
  const [tab, setTab] = useState(0);
  const [agent, setAgent] = useState(0);
  const [repo, setRepo] = useState(0);
  const [name, setName] = useState('');
  const [sessions, setSessions] = useState<{ repo: number; agent: number; name: string; running: boolean; archived: boolean }[]>([]);
  const [current, setCurrent] = useState(0);
  const [message, setMessage] = useState('');
  const agents = ['Claude Code', 'Codex'];
  const repos = ['Grocery', 'TrackMesh'];
  const item = sessions[current];
  function update(change: Partial<typeof item>) {
    setSessions(sessions.map((old, i) => i === current ? { ...old, ...change } : old));
  }
  return <>
    <Tabs labels={[t('Projects', 'Projeler'), t('Sessions', 'Oturumlar'), t('Panel', 'Panel')]} active={tab} choose={setTab} />
    {tab === 0 && <>
      <Tabs labels={repos} active={repo} choose={setRepo} />
      <Tabs labels={agents} active={agent} choose={setAgent} />
      <button className="btn" onClick={() => {
        setSessions([...sessions, { repo, agent, name: agents[agent], running: true, archived: false }]);
        setCurrent(sessions.length);
        setTab(1);
      }}>{t('New session', 'Yeni oturum')}</button>
    </>}
    {tab === 1 && <>
      {repos.map((label, r) => <div key={r} className="tile">
        <strong>{label}</strong>
        <Row>{sessions.map((session, i) => session.repo === r && <button className="btn" key={i}
          aria-pressed={current === i} onClick={() => setCurrent(i)}>
          {session.name} · {session.archived ? t('Archived', 'Arşivlendi') : session.running ? t('Running', 'Çalışıyor') : t('Closed', 'Kapalı')}
        </button>)}</Row>
      </div>)}
      {item && <Row>
        <button className="btn" onClick={() => update({ running: !item.running, archived: false })}>
          {item.running ? t('Close', 'Kapat') : t('Resume', 'Devam et')}
        </button>
        <button className="btn" onClick={() => setTab(2)}>{t('Open panel', 'Paneli aç')}</button>
        {!item.running && <>
          <label>{t('Session name', 'Oturum adı')}<input type="text" value={name} onChange={e => setName(e.target.value)} /></label>
          <button className="btn" disabled={!name.trim()} onClick={() => { update({ name: name.trim() }); setName(''); }}>{t('Rename', 'Yeniden adlandır')}</button>
          <button className="btn" disabled={item.archived} onClick={() => update({ archived: true })}>{t('Archive', 'Arşivle')}</button>
          <button className="btn" onClick={() => {
            setSessions(sessions.filter((_, i) => i !== current));
            setCurrent(0);
          }}>{t('Delete', 'Sil')}</button>
        </>}
      </Row>}
    </>}
    {tab === 2 && item && <div className="tile">
      <strong>{repos[item.repo]} · {agents[item.agent]} · {item.name}</strong>
      <p>{t('Context · 5h · Weekly', 'Bağlam · 5 sa · Haftalık')}</p>
      <label>{t('Terminal message', 'Terminal mesajı')}<textarea value={message} onChange={e => setMessage(e.target.value)} /></label>
      <p>{item.running && message}</p>
    </div>}
    {tab !== 0 && !item && <button className="btn" onClick={() => setTab(0)}>{t('Start a session', 'Oturum başlat')}</button>}
  </>;
}

export function Voice({ locale }: Props) {
  const t = words(locale);
  const [listening, setListening] = useState(false);
  const [copy, setCopy] = useState(0);
  const [text, setText] = useState('');
  const [result, setResult] = useState('');
  const sample = t('Open the meal plan.', 'Yemek planını aç.');
  function finish(enter: boolean) {
    setListening(false);
    setResult(copy ? t('Copied', 'Kopyalandı') : t('Pasted', 'Yapıştırıldı'));
    if (!copy) setText(text + sample + (enter ? '\n' : ''));
  }
  return <>
    <Tabs labels={[t('Paste', 'Yapıştır'), t('Copy only', 'Yalnızca panoya kopyala')]} active={copy} choose={setCopy} />
    <label>{t('Focused window', 'Odaktaki pencere')}<textarea value={text} onChange={e => setText(e.target.value)} /></label>
    <p role="status">{listening ? t('Listening', 'Dinleniyor') : result || t('Ready', 'Hazır')}</p>
    <p className="demo-note">{t('Sample speech', 'Örnek konuşma')} · {sample}</p>
    <Row>
      <button className="btn btn--primary" onClick={() => {
        if (listening) finish(false);
        else { setResult(''); setListening(true); }
      }}>{listening ? t('Finish', 'Bitir') : t('Start', 'Başlat')} · Ctrl+Alt+Space</button>
      {listening && <>
        <button className="btn" onClick={() => finish(true)}>{t('Finish + Enter', 'Bitir + Enter')} · Ctrl+Alt+Enter</button>
        <button className="btn" onClick={() => { setListening(false); setResult(''); }}>{t('Cancel', 'İptal')} · Ctrl+Alt+Backspace</button>
      </>}
    </Row>
  </>;
}

export function Reader({ locale }: Props) {
  const t = words(locale);
  const [format, setFormat] = useState(0);
  const [page, setPage] = useState(0);
  const pages = [t('Meal plan', 'Yemek planı'), t('Shopping list', 'Alışveriş listesi'), t('Nutrition', 'Besin değerleri')];
  return <>
    <Tabs labels={['PDF', 'Word']} active={format} choose={i => { setFormat(i); setPage(0); }} />
    <div className="tile">
      <p>{t('Visible page', 'Görünen sayfa')} · {page + 1}/{pages.length}</p>
      <strong>{pages[page]}</strong>
    </div>
    <Row>
      <button className="btn" disabled={!page} onClick={() => setPage(page - 1)}>{t('Previous', 'Önceki')}</button>
      <button className="btn" disabled={page === pages.length - 1} onClick={() => setPage(page + 1)}>{t('Next', 'Sonraki')}</button>
    </Row>
  </>;
}

export function Woodcraft({ locale }: Props) {
  const t = words(locale);
  const [part, setPart] = useState(0);
  const [point, setPoint] = useState(-1);
  const [joined, setJoined] = useState(false);
  return <>
    <Tabs labels={[t('Board', 'Tahta'), t('Dowel', 'Çubuk')]} active={part} choose={i => { setPart(i); setJoined(false); }} />
    <p>{t('Choose a connection point on the board.', 'Tahtada bir bağlantı noktası seçin.')}</p>
    <div className="wood">
      {[0, 1].map(i => <button className="btn disc" key={i} aria-pressed={point === i}
        aria-label={t('Connection point', 'Bağlantı noktası') + ' ' + (i + 1)}
        onClick={() => { setPoint(i); setJoined(false); }}>●</button>)}
      {joined && <span className={part ? 'dowel' : ''} style={{ left: point ? '80%' : '20%' }} />}
    </div>
    <Row>
      <button className="btn" disabled={point < 0} onClick={() => setJoined(!joined)}>
        {joined ? t('Detach', 'Ayır') : t('Snap together', 'Birleştir')}
      </button>
    </Row>
  </>;
}

export function Concept({ locale }: Props) {
  const t = words(locale);
  const [layout, setLayout] = useState(0);
  const [dark, setDark] = useState(0);
  return <>
    <Tabs labels={[t('Desk', 'Masa'), t('Lab', 'Laboratuvar'), t('Cards', 'Kartlar')]} active={layout} choose={setLayout} />
    <Tabs labels={[t('Light', 'Açık'), t('Dark', 'Koyu')]} active={dark} choose={setDark} />
    <div className={'concept layout' + layout} style={{ background: dark ? '#202630' : '#f4f1e6', color: dark ? '#fff' : '#202630' }}>
      <strong>{t('Economics', 'Ekonomi')}</strong>
      <span>{t('Writing', 'Yazılar')}</span>
      <span>{t('About', 'Hakkında')}</span>
    </div>
  </>;
}
