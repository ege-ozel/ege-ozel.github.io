import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { sampleMeals, sampleShopping, sampleTotals } from '../src/data/groceryDemo';
import GrocerySample from '../src/demos/GrocerySample';

describe('sample meal plan', () => {
  it('adds per-100g nutrition values across portions', () => {
    const totals = sampleTotals({ 'tavuk-pirinc-brokoli': 2 });
    expect(totals.kcal).toBeCloseTo(866);
    expect(totals.protein).toBeCloseTo(81.62);
    expect(sampleTotals({}).kcal).toBe(0);
  });
  it('combines shared ingredients and accounts for servings', () => {
    const list = sampleShopping({ 'tavuk-pirinc-brokoli': 2, 'somon-brokoli-zeytinyagi': 1 });
    expect(list.find((item) => item.name.tr === 'brokoli')?.grams).toBe(300);
    expect(list.find((item) => item.name.tr === 'pirinç')?.grams).toBe(120);
    expect(sampleShopping({})).toEqual([]);
  });
});

describe('Grocery sample', () => {
  it.each(['en', 'tr'] as const)('starts with one meal and its shopping list in %s', (locale) => {
    const html = renderToStaticMarkup(createElement(GrocerySample, { locale }));
    for (const meal of sampleMeals) expect(html).toContain(meal.name[locale]);
    for (const item of sampleShopping({ [sampleMeals[0].id]: 1 })) expect(html).toContain(item.name[locale]);
    expect(html.match(/type="checkbox"/g)).toHaveLength(sampleMeals[0].items.length);
    expect(html).toContain(locale === 'en' ? 'Shopping list' : 'Alışveriş listesi');
    expect(html).not.toContain('undefined');
  });

  it('stays small: a handful of meals', () => {
    expect(sampleMeals.length).toBeLessThanOrEqual(4);
  });
});
