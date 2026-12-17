import { describe, expect, it } from 'vitest';
import { resolveCourseKey } from '../shared/courseRegistry';
import { getActiveIndividualProductByKey, getTeamCourseOptions, getUnlockedExamTypes, formatProductPrice } from '../shared/products';
import { getCourseKeyPricingBand, getFlexListPrice } from './teams/teamFlexPricing';
import { getCoursePassPrice } from '../shared/pricingCatalogue';
import { getSubscriptionExamTypes } from './stripe/subscriptionProducts';

const key = 'limited-surface-water';

describe('owner-approved Ontario Limited Surface Water release', () => {
  it('resolves to its own active Ontario bank and study routes', () => {
    expect(resolveCourseKey(key)).toMatchObject({
      courseKey: key,
      questionBankKey: key,
      provinceOrRegion: 'ontario',
      examFamily: 'ontario',
      quizPath: '/limited-surface-water',
      mockExamPath: '/limited-surface-water-mock',
      flashcardPath: '/limited-surface-water-flashcards',
      teamAssignable: true,
      isActive: true,
    });
  });

  it('has only the approved Canadian individual price and unlocks its own bank', () => {
    const product = getActiveIndividualProductByKey(key);
    expect(product).toMatchObject({ key, priceCAD: 4900, examTypes: [key] });
    expect(product).not.toHaveProperty('priceUSD');
    expect(product).not.toHaveProperty('currency', 'usd');
    expect(formatProductPrice(product!)).toContain('49');
    expect(getUnlockedExamTypes(key)).toEqual([key]);
  });

  it('uses the existing OIT Flex prices for both supported terms', () => {
    const band = getCourseKeyPricingBand(key);
    expect(band).toEqual({ examFamily: 'ontario', pricingBand: 'oit', courseLevel: null });
    for (const term of [3, 6] as const) {
      expect(getCoursePassPrice(key, term)).toBe(getCoursePassPrice('oit', term));
      expect(getFlexListPrice(band.examFamily, band.pricingBand, term)).toBe(getCoursePassPrice(key, term));
    }
  });

  it('is assignable only in Ontario Teams and covered by the approved Ontario bundles', () => {
    expect(getTeamCourseOptions('ontario').some(course => course.key === key)).toBe(true);
    expect(getTeamCourseOptions('western').some(course => course.key === key)).toBe(false);
    expect(getSubscriptionExamTypes('class1', 'ontario')).toContain(key);
    expect(getSubscriptionExamTypes('all-access', 'ontario')).toContain(key);
    expect(getSubscriptionExamTypes('class2', 'ontario')).not.toContain(key);
    expect(getSubscriptionExamTypes('all-access', 'western')).not.toContain(key);
  });
});
