import type { Locale } from '../types';

export function GroceryIntro({ locale }: { locale: Locale }) {
  const tr = locale === 'tr';
  return <header className="demo-intro">
    <p className="demo-note">{tr ? 'Örnek verilerle demo' : 'Demo with sample data'}</p>
    <h2>{tr ? 'Bugün ne pişirsem?' : 'What shall I cook today?'}</h2>
    <p>{tr ? 'Örnek yemekler → Plana ekle → Alışveriş listesi' : 'Sample meals → Add to plan → Shopping list'}</p>
    <p className="demo-note">{tr ? 'Bu örnek gerçek uygulamanın öneri motorunu ve eşitlemesini çalıştırmaz. Veriler geçicidir ve kişisel beslenme önerisi değildir.' : 'This sample does not run the app’s recommendation engine or sync. Data is temporary and is not personalised nutrition advice.'}</p>
  </header>;
}
