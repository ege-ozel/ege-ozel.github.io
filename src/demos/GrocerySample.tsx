import './grocery.css';
import { GroceryIntro } from '../components/GroceryIntro';
import { useState } from 'react';
import { macros, sampleMeals, sampleShopping, sampleTotals, type Macro, type SampleId, type SamplePlan } from '../data/groceryDemo';
import type { Locale } from '../types';

const marks = {
  meals: 'M3 14h18a9 9 0 0 1-18 0M8 21h8M6 11c-2-3 2-3 0-6m6 6c-2-3 2-3 0-6m6 6c-2-3 2-3 0-6',
  plan: 'M5 4h14v17H5zM8 2v4m8-4v4M5 9h14m-11 6 2 2 5-5',
  nutrition: 'M12 7c-8-5-12 4-7 12 2 4 5 1 7 1s5 3 7-1c5-8 1-17-7-12M12 7q0-5 5-5',
  shopping: 'M2 3h3l3 13h11l3-9H6M9 20a1 1 0 1 0 0 .1M18 20a1 1 0 1 0 0 .1',
};

type View = 'meals' | 'plan' | 'shopping' | 'nutrition';

const foods = [...new Map(sampleMeals.flatMap(meal => [...meal.items])
  .map(item => [item.name.tr, item] as const)).values()];

function Nutrition({ locale, labels }: { locale: Locale; labels: Record<Macro, string> }) {
  const tr = locale === 'tr';
  const [query, setQuery] = useState('');
  const [pair, setPair] = useState([0, 1]);
  const matches = foods.filter(item => item.name[locale].toLocaleLowerCase(locale)
    .includes(query.toLocaleLowerCase(locale)));
  return <section className="trial-body">
    <label>{tr ? 'Besin ara' : 'Search foods'}
      <input type="search" value={query} onChange={event => setQuery(event.target.value)} />
    </label>
    <div className="trial-row">
      {matches.map(item => <button className="btn btn--small" key={item.name.tr}
        onClick={() => setPair([foods.indexOf(item), pair[0]])}>{item.name[locale]}</button>)}
      {!matches.length && <p>{tr ? 'Sonuç yok' : 'No results'}</p>}
    </div>
    <div className="trial-row">
      {pair.map((index, side) => <label key={side}>{tr ? 'Besin' : 'Food'} {side + 1}
        <select value={index} onChange={event => setPair(pair.map((old, i) => i === side ? +event.target.value : old))}>
          {foods.map((food, i) => <option key={i} value={i}>{food.name[locale]}</option>)}
        </select>
      </label>)}
    </div>
    <table>
      <thead><tr><th>100 g</th>{pair.map((index, i) => <th key={i}>{foods[index].name[locale]}</th>)}</tr></thead>
      <tbody>{macros.map(key => <tr key={key}><th scope="row">{labels[key]}</th>
        {pair.map((index, i) => <td key={i}>{foods[index].nutrition[key].toLocaleString(locale)} {key === 'kcal' ? 'kcal' : 'g'}</td>)}
      </tr>)}</tbody>
    </table>
  </section>;
}

export default function GrocerySample({ locale }: { locale: Locale }) {
  const [plans, setPlans] = useState<SamplePlan[]>([{}, {}, {}, {}]);
  const [slot, setSlot] = useState(0);
  const plan = plans[slot];
  const combined: SamplePlan = {};
  for (const meal of sampleMeals) {
    combined[meal.id] = plans.reduce((sum, part) => sum + (part[meal.id] ?? 0), 0);
  }
  const [view, setView] = useState<View>('meals');
  const [history, setHistory] = useState<SamplePlan[][]>([]);
  const [resetKey, setResetKey] = useState(0);
  const [notice, setNotice] = useState('');
  const tr = locale === 'tr';
  const labels: Record<Macro, string> = { kcal: tr ? 'Enerji' : 'Energy', protein: tr ? 'Protein' : 'Protein', carbs: tr ? 'Karbonhidrat' : 'Carbs', fat: tr ? 'Yağ' : 'Fat', fiber: tr ? 'Lif' : 'Fibre' };
  const totals = sampleTotals(combined);
  const shopping = sampleShopping(combined);
  const count = Object.values(combined).reduce((sum, quantity) => sum + (quantity ?? 0), 0);
  const change = (id: SampleId, amount: number) => {
    setHistory(old => [...old.slice(-4), plans]);
    setPlans(plans.map((old, i) => i === slot ? { ...old, [id]: Math.max(0, Math.min(10, (old[id] ?? 0) + amount)) } : old));
  };
  const add = (id: SampleId, name: string) => {
    change(id, 1);
    setNotice(tr ? `${name} plana eklendi.` : `${name} added to the plan.`);
  };
  const reset = () => { setHistory([]); setPlans([{}, {}, {}, {}]); setSlot(0); setResetKey(resetKey + 1); setNotice(tr ? 'Örnek sıfırlandı.' : 'Sample reset.'); setView('meals'); };
  const number = (value: number, key: Macro) => key === 'kcal' ? String(Math.round(value)) : value.toLocaleString(locale, { maximumFractionDigits: 1 });
  const nav: { id: View; label: string }[] = [
    { id: 'meals', label: tr ? 'Yemekler' : 'Meals' },
    { id: 'plan', label: tr ? 'Yemek planı' : 'Meal plan' },
    { id: 'nutrition', label: tr ? 'Besin değerleri' : 'Nutrition' },
    { id: 'shopping', label: tr ? 'Alışveriş' : 'Shopping' },
  ];
  return (
    <div className="grocery-demo__body">
        <GroceryIntro locale={locale} />
        <nav className="demo-nav grocery-sections" aria-label={tr ? 'Örnek demo bölümleri' : 'Sample demo sections'}>
          {nav.map((item) => <button type="button" key={item.id} aria-pressed={view === item.id} onClick={() => setView(item.id)}><svg className="grocery-mark" viewBox="0 0 24 24" aria-hidden="true">
              <path d={marks[item.id]} />
            </svg>{item.label}{item.id === 'plan' && count > 0 ? ` (${count})` : ''}</button>)}
        </nav>
        {(view === 'meals' || view === 'plan') && <div className="demo-nav grocery-slots">
          {(tr ? ['İlk Öğün', 'Ara Öğün', 'Son Öğün', 'Ara Öğün'] : ['First meal', 'Snack', 'Last meal', 'Snack'])
            .map((label, i) => <button key={i} aria-pressed={slot === i} onClick={() => setSlot(i)}>
              {label}{i % 2 === 1 ? ' ' + (i + 1) / 2 : ''} · {Object.values(plans[i]).reduce((sum, n) => sum + (n ?? 0), 0)}
            </button>)}
        </div>}
        <p className="sr-only" aria-live="polite">{notice}</p>
        {view === 'meals' && <section aria-labelledby="demo-meals-title">
          <div className="demo-heading"><h3 id="demo-meals-title">{tr ? 'Örnek yemekler' : 'Sample meals'}</h3><span>{tr ? 'Birini seçip plana ekleyin' : 'Pick one to add to your plan'}</span></div>
          <div className="demo-meals">
            {sampleMeals.map((meal) => {
              const mealTotal = sampleTotals({ [meal.id]: 1 });
              return <article className="demo-meal" key={meal.id}>
                <div className="demo-meal__top"><h4>{meal.name[locale]}</h4><span>{meal.minutes} {tr ? 'dk' : 'min'}</span></div>
                <p>{meal.items.map((item) => item.name[locale]).join(' · ')}</p>
                <p className="demo-meal__macros">{number(mealTotal.kcal, 'kcal')} kcal · {number(mealTotal.protein, 'protein')} g {tr ? 'protein' : 'protein'}</p>
                <button type="button" className="btn btn--small" disabled={(plan[meal.id] ?? 0) >= 10} onClick={() => add(meal.id, meal.name[locale])}><span aria-hidden="true">+</span>{tr ? 'Plana ekle' : 'Add to plan'}</button>
              </article>;
            })}
          </div>
          <button type="button" className="btn demo-next" onClick={() => setView('plan')}>{tr ? 'Yemek planını gör' : 'View meal plan'} →</button>
        </section>}
        {view === 'plan' && <section aria-labelledby="demo-plan-title">
          <div className="demo-heading"><h3 id="demo-plan-title">{tr ? 'Günlük toplam' : 'Daily totals'}</h3><span>{tr ? 'Tüm öğünler' : 'All meals'}</span></div>
          <div className="demo-totals">{macros.map((key) => <div key={key}><span>{labels[key]}</span><strong>{number(totals[key], key)} <small>{key === 'kcal' ? 'kcal' : 'g'}</small></strong></div>)}</div>
          {!Object.values(plan).some(Boolean) ? <p className="demo-empty">{tr ? 'Henüz öğün eklenmedi. Yemekler bölümünden bir seçim yapın.' : 'No meals yet. Pick one from the meals section.'}</p> : <ul className="demo-plan">
            {sampleMeals.filter((meal) => (plan[meal.id] ?? 0) > 0).map((meal) => <li key={meal.id}><div><strong>{meal.name[locale]}</strong><p>{tr ? 'Porsiyon' : 'Servings'}: {plan[meal.id]}</p></div><div className="demo-stepper"><button type="button" aria-label={`${meal.name[locale]} ${tr ? 'porsiyon azalt' : 'remove one serving'}`} onClick={() => change(meal.id, -1)}>−</button><span>{plan[meal.id]}</span><button type="button" aria-label={`${meal.name[locale]} ${tr ? 'porsiyon artır' : 'add one serving'}`} disabled={(plan[meal.id] ?? 0) >= 10} onClick={() => change(meal.id, 1)}>+</button></div></li>)}
          </ul>}
          <div className="demo-actions"><button type="button" className="btn" onClick={() => setView('meals')}>{tr ? 'Yemek ekle' : 'Add meals'}</button><button type="button" className="btn btn--primary" onClick={() => setView('shopping')}>{tr ? 'Alışveriş listesini gör' : 'View shopping list'} →</button></div>
        </section>}
        {view === 'nutrition' && <Nutrition locale={locale} labels={labels} />}
        {view === 'plan' && <div className="demo-actions">
          <button className="btn" disabled={!Object.values(plan).some(Boolean)} onClick={() => {
            setHistory(old => [...old.slice(-4), plans]);
            setPlans(plans.map((old, i) => i === slot ? {} : old));
          }}>{tr ? 'Öğünü temizle' : 'Clear meal'}</button>
          <button className="btn" disabled={!count} onClick={() => {
            setHistory(old => [...old.slice(-4), plans]);
            setPlans([{}, {}, {}, {}]);
          }}>{tr ? 'Günü temizle' : 'Clear day'}</button>
          <button className="btn" disabled={!history.length} onClick={() => {
            const previous = history[history.length - 1];
            const changedSlot = previous.findIndex((old, i) => old !== plans[i]);
            if (changedSlot >= 0) setSlot(changedSlot);
            setPlans(previous);
            setHistory(history.slice(0, -1));
          }}>{tr ? 'Geri al' : 'Undo'}</button>
        </div>}
        <section hidden={view !== 'shopping'} aria-labelledby="demo-shopping-title">
          <div className="demo-heading"><h3 id="demo-shopping-title">{tr ? 'Örnek alışveriş listesi' : 'Sample shopping list'}</h3><span>{tr ? 'Plandaki malzemeler birleştirilir' : 'Ingredients are combined from your plan'}</span></div>
          <Shopping key={resetKey} locale={locale} meals={shopping} />
          <p className="demo-note">{tr ? 'Gramajlar kaynak veride belirtildiği gibi çiğ, kuru veya tüketime hazır olabilir. Besin değerleri yaklaşık olup Grocery’nin örnek kataloğundan hesaplanır.' : 'Weights may be raw, dry or ready-to-eat as in the source data. Nutrition totals are approximate and calculated from Grocery’s sample catalog.'}</p>
          <button type="button" className="btn demo-next" onClick={() => setView('plan')}>← {tr ? 'Yemek planına dön' : 'Back to meal plan'}</button>
        </section>
        <div className="demo-footer"><a href="https://github.com/ozan-ozel/grocery/blob/master/data/nutrition.json" target="_blank" rel="noopener noreferrer">{tr ? 'Örnek besin verilerinin kaynağı' : 'Sample nutrition data source'} ↗</a><button type="button" onClick={reset}>{tr ? 'Örneği sıfırla' : 'Reset sample'}</button></div>
      </div>

  );
}


type Purchase = { name: string; grams?: number; checked: boolean };

function Shopping({ locale, meals }: { locale: Locale; meals: ReturnType<typeof sampleShopping> }) {
  const tr = locale === 'tr';
  const [items, setItems] = useState<Purchase[]>([]);
  const [lists, setLists] = useState<Purchase[][]>([]);
  const [query, setQuery] = useState('');
  const [archive, setArchive] = useState(false);
  const previous = [...new Set(lists.flat().map(item => item.name))];
  const matches = previous.filter(name => query && name.toLocaleLowerCase(locale).includes(query.toLocaleLowerCase(locale)));
  function insert(incoming: Purchase[]) {
    const next = [...items];
    for (const item of incoming) {
      if (!next.some(old => old.name === item.name)) next.push({ ...item, checked: false });
    }
    setItems(next);
    setQuery('');
    setArchive(false);
  }
  return <div className="trial-body">
    <div className="demo-nav">
      <button aria-pressed={!archive} onClick={() => setArchive(false)}>{tr ? 'Güncel liste' : 'Current list'}</button>
      <button aria-pressed={archive} onClick={() => setArchive(true)}>{tr ? 'Geçmiş' : 'History'}</button>
    </div>
    {archive ? <>
      {!lists.length && <p>{tr ? 'Henüz tamamlanan liste yok.' : 'No finished lists yet.'}</p>}
      {lists.map((list, i) => <div className="tile" key={i}>
        <p>{list.map(item => item.name).join(' · ')}</p>
        <div className="trial-row">
          <button className="btn" onClick={() => insert(list)}>{tr ? 'Tekrar kullan' : 'Reuse'}</button>
          <button className="btn" onClick={() => setLists(lists.filter((_, j) => j !== i))}>{tr ? 'Sil' : 'Delete'}</button>
        </div>
      </div>)}
    </> : <>
      <form className="trial-row" onSubmit={e => {
        e.preventDefault();
        if (query.trim()) insert([{ name: query.trim(), checked: false }]);
      }}>
        <label>{tr ? 'Ürün adı' : 'Item name'}<input type="text" value={query} onChange={e => setQuery(e.target.value)} /></label>
        <button className="btn" disabled={!query.trim()}>{tr ? 'Ekle' : 'Add'}</button>
      </form>
      {matches.length > 0 && <div className="demo-nav">{matches.map(name => <button key={name}
        onClick={() => insert([{ name, checked: false }])}>{name}</button>)}</div>}
      {meals.length > 0 && <button className="btn" onClick={() => insert(meals.map(item => ({
        name: item.name[locale], grams: item.grams, checked: false,
      })))}>{tr ? 'Plandaki malzemeleri ekle' : 'Add ingredients from plan'}</button>}
      <ul className="demo-shopping">{items.map((item, i) => <li key={item.name}>
        <label><input type="checkbox" checked={item.checked} onChange={() => setItems(items.map((old, j) =>
          i === j ? { ...old, checked: !old.checked } : old))} />
          <span>{item.name}</span>{item.grams && <strong>{item.grams} g</strong>}
        </label>
        <button className="btn btn--small" aria-label={(tr ? 'Sil ' : 'Remove ') + item.name}
          onClick={() => setItems(items.filter((_, j) => i !== j))}>{tr ? 'Sil' : 'Remove'}</button>
      </li>)}</ul>
      <button className="btn" disabled={!items.length} onClick={() => {
        setLists([items, ...lists]);
        setItems([]);
        setArchive(true);
      }}>{tr ? 'Yeni liste başlat' : 'Start new list'}</button>
    </>}
  </div>;
}
