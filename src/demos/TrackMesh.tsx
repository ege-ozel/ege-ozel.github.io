import { useState } from 'react';
import { Row, Tabs, words, type Props } from './common';

export function TrackMesh({ locale }: Props) {
  const t = words(locale);
  const [mode, setMode] = useState(0);
  const [step, setStep] = useState(0);
  const [closed, setClosed] = useState(false);
  const [local, setLocal] = useState(false);
  const [removed, setRemoved] = useState(false);
  const [paused, setPaused] = useState(false);
  const [backup, setBackup] = useState(false);
  const [automatic, setAutomatic] = useState(false);
  const labels = [t('Pair devices', 'Cihazları eşleştir'), t('Share & Get', 'Paylaş ve al'),
    t('Conflict', 'Çakışma'), t('Resume', 'Devam et')];
  function choose(index: number) {
    setMode(index);
    setStep(index === 3 ? 3 : 0);
    setClosed(false);
    setLocal(false);
    setRemoved(false);
    setPaused(index === 3);
    setBackup(false);
  }
  const pairing = [
    [t('Pick the DAW project folder.', 'DAW proje klasörünü seçin.'), t('Add project', 'Proje ekle')],
    [t('Choose who can access this project.', 'Bu projeye kimin erişebileceğini seçin.'), t('Invite collaborator', 'İş birliği daveti gönder')],
    [t('Single-use link · Expires in 15 minutes', 'Tek kullanımlık bağlantı · 15 dakika geçerli'), t('Open invite on Studio B', 'Daveti Stüdyo B’de aç')],
    [t('Studio B requests access.', 'Stüdyo B erişim istiyor.'), t('Approve', 'Onayla')],
  ];
  const share = [
    [t('Save the project in your DAW on Studio A.', 'Stüdyo A’da projeyi DAW’da kaydedin.'), t('Save', 'Kaydet')],
    [t('Studio A saved the project.', 'Stüdyo A projeyi kaydetti.'), t('Share current version', 'Geçerli sürümü paylaş')],
    [t('Studio B · A signed version is available.', 'Stüdyo B · İmzalı bir sürüm hazır.'), t("Get collaborator’s version", 'İş birliği yapılan kişinin sürümünü al')],
  ];
  const conflict = mode === 2 && step === 3;
  return <>
    <div className="mesh-title"><img src="/media/demos/trackmesh.svg" alt="" width="32" height="32" />TrackMesh</div>
    <Tabs labels={labels} active={mode} choose={choose} />
    <div className="tile">
      <div className="mesh-project">
        <strong>Neon Forest</strong>
        <span>{removed || (mode === 0 && step < 4) ? t('Studio A', 'Stüdyo A') : t('Studio A ↔ Studio B', 'Stüdyo A ↔ Stüdyo B')}</span>
      </div>
      {mode === 0 ? step < pairing.length ? <>
        <p role="status">{pairing[step][0]}</p>
        <Row><button className="btn btn--primary" onClick={() => setStep(step + 1)}>{pairing[step][1]}</button>
          {step === 3 && <button className="btn" onClick={() => choose(0)}>{t('Reject', 'Reddet')}</button>}
        </Row>
      </> : <>
        <p role="status">{removed ? t('Studio B removed.', 'Stüdyo B kaldırıldı.') :
          t('Connected · First version downloaded to an empty folder on Studio B.', 'Bağlandı · İlk sürüm Stüdyo B’de boş bir klasöre indirildi.')}</p>
        {!removed && <Row>
          <button className="btn" onClick={() => choose(1)}>{labels[1]}</button>
          <button className="btn" onClick={() => setRemoved(true)}>{t('Remove Studio B', 'Stüdyo B’yi kaldır')}</button>
        </Row>}
      </> : step < 3 ? <>
        <p role="status">{share[step][0]}</p>
        {step === 0 && <label><span><input type="checkbox" checked={automatic} onChange={e => setAutomatic(e.target.checked)} />
          {t('Share on save · VST3', 'Kaydederken paylaş · VST3')}</span></label>}
        {mode === 2 && <p>{t('Studio B also edited the project.', 'Stüdyo B de projeyi düzenledi.')}</p>}
        <Row><button className="btn btn--primary" onClick={() => setStep(step === 0 && automatic ? 2 : step + 1)}>{share[step][1]}</button></Row>
      </> : conflict ? <>
        <p role="status">{t('Both studios made changes. Which version should Studio B keep?', 'İki stüdyo da değişiklik yaptı. Stüdyo B hangi sürümü tutmalı?')}</p>
        <Row>
          <button className="btn" onClick={() => { setLocal(true); setStep(5); }}>{t('Keep local', 'Yerel sürümü tut')}</button>
          <button className="btn" onClick={() => setStep(4)}>{t('Keep collaborator’s version', 'Diğer sürümü tut')}</button>
        </Row>
      </> : step < 5 ? <>
        <p role="status">{paused ? t('Download stopped. Verified chunks are saved.', 'İndirme durdu. Doğrulanan parçalar saklandı.') :
          t('Review changes on Studio B', 'Stüdyo B’de değişiklikleri incele')}</p>
        <ul className="mesh-changes">
          <li><span>+ Bass.wav</span>{t('Added', 'Eklendi')}</li>
          <li><span>~ Neon Forest.als</span>{t('Changed', 'Değişti')}</li>
          <li><span>− Take.wav</span>{t('Removed', 'Kaldırıldı')}</li>
        </ul>
        <p className="demo-note">{t('Only changed 4 MiB chunks travel. Each is checked with BLAKE3.', 'Yalnızca değişen 4 MiB’lık parçalar aktarılır. Her parça BLAKE3 ile doğrulanır.')}</p>
        <label><span><input type="checkbox" checked={closed} onChange={e => setClosed(e.target.checked)} />
          {t('Project closed in the DAW', 'Proje DAW’da kapalı')}</span></label>
        <Row>
          <button className="btn btn--primary" disabled={!closed} onClick={() => setStep(5)}>
            {paused ? t('Resume Get', 'İndirmeye devam et') : t('Get', 'Al')}
          </button>
          <button className="btn" onClick={() => choose(mode)}>{t('Cancel', 'İptal')}</button>
        </Row>
      </> : <>
        <p role="status">{local ? t('Local version kept.', 'Yerel sürüm korundu.') :
          t('Version applied. Previous files backed up.', 'Sürüm uygulandı. Önceki dosyalar yedeklendi.')}</p>
        {!local && <button className="btn" aria-expanded={backup} onClick={() => setBackup(!backup)}>{t('View backup', 'Yedeği gör')}</button>}
        {backup && <p>Neon Forest.als · Take.wav</p>}
      </>}
      <Row><button className="btn btn--small" onClick={() => choose(mode)}>{t('Start over', 'Baştan başla')}</button></Row>
    </div>
  </>;
}
