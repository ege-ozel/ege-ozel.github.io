import { useState } from 'react';
import { macros, sampleMeals, sampleShopping, sampleTotals, type Macro, type SampleId, type SamplePlan } from '../data/groceryDemo';
import type { Locale } from '../types';

const MOST = 5;

const macroLabel: Record<Macro, Record<Locale, string>> = {
  kcal: { en: 'Energy', tr: 'Enerji' },
  protein: { en: 'Protein', tr: 'Protein' },
  carbs: { en: 'Carbs', tr: 'Karbonhidrat' },
  fat: { en: 'Fat', tr: 'Yağ' },
  fiber: { en: 'Fibre', tr: 'Lif' },
};

/** Grocery's idea on one screen: pick meals, and the day's totals and the shopping list follow. */
export default function GrocerySample({ locale }: { locale: Locale }) {
  const tr = locale === 'tr';
  const [plan, setPlan] = useState<SamplePlan>({ [sampleMeals[0].id]: 1 });
  const [bought, setBought] = useState<string[]>([]);
  const totals = sampleTotals(plan);
  const shopping = sampleShopping(plan);
  const change = (id: SampleId, by: number) =>
    setPlan((old) => ({ ...old, [id]: Math.max(0, Math.min(MOST, (old[id] ?? 0) + by)) }));
  const check = (name: string) =>
    setBought((old) => (old.includes(name) ? old.filter((n) => n !== name) : [...old, name]));

  return (
    <div className="sample">
      <section className="sample__meals" aria-labelledby="sample-meals">
        <h3 id="sample-meals">{tr ? 'Ne pişirsem?' : 'What shall I cook?'}</h3>
        <ul>
          {sampleMeals.map((meal) => {
            const count = plan[meal.id] ?? 0;
            const name = meal.name[locale];
            return (
              <li key={meal.id} className={count ? 'sample__meal is-on' : 'sample__meal'}>
                <span>
                  <strong>{name}</strong>
                  <small>
                    {Math.round(sampleTotals({ [meal.id]: 1 }).kcal)} kcal · {meal.minutes} {tr ? 'dk' : 'min'}
                  </small>
                </span>
                <span className="sample__stepper">
                  <button type="button" disabled={!count} aria-label={tr ? `${name}: azalt` : `${name}: one less`} onClick={() => change(meal.id, -1)}>
                    −
                  </button>
                  <output>{count}</output>
                  <button type="button" disabled={count >= MOST} aria-label={tr ? `${name}: ekle` : `${name}: add`} onClick={() => change(meal.id, 1)}>
                    +
                  </button>
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="sample__list" aria-labelledby="sample-list">
        <h3 id="sample-list">{tr ? 'Alışveriş listesi' : 'Shopping list'}</h3>
        {shopping.length ? (
          <ul>
            {shopping.map((item) => (
              <li key={item.name.en}>
                <label>
                  <input type="checkbox" checked={bought.includes(item.name.en)} onChange={() => check(item.name.en)} />
                  <span>{item.name[locale]}</span>
                  <strong>{item.grams} g</strong>
                </label>
              </li>
            ))}
          </ul>
        ) : (
          <p className="sample__empty">{tr ? 'Bir yemek ekleyin; malzemeleri burada toplanır.' : 'Add a meal; its ingredients gather here.'}</p>
        )}
      </section>

      <dl className="sample__totals" aria-label={tr ? 'Günün toplamı' : 'Totals for the day'}>
        {macros.map((key) => (
          <div key={key}>
            <dt>{macroLabel[key][locale]}</dt>
            <dd>
              {Math.round(totals[key]).toLocaleString(locale)} <small>{key === 'kcal' ? 'kcal' : 'g'}</small>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
