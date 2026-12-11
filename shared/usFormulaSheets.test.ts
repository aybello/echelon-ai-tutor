import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { getUsFormulaCategories } from './usFormulaSheets';
const formula = (stream: string, name: string) => getUsFormulaCategories(stream).flatMap(c => c.formulas).find(f => f.name === name)!;
describe('US formula and game teaching corrections', () => {
  it('keeps area times velocity in cubic feet per second', () => {
    expect(formula('water-treatment', 'Flow / Volume / Velocity').units).toBe('cfs with A in sq ft and V in ft/s');
  });
  it('states no inflow for the simple pump-capacity example', () => {
    expect(formula('wastewater-collection', 'Pump Capacity Check').example?.problem).toContain('With no inflow');
    expect(formula('wastewater-collection', 'Pump Capacity Check').tip).toContain('plus inflow');
  });
  it('uses effective T10 contact time and a real volume denominator', () => {
    expect(formula('water-treatment', 'CT (disinfection)').example?.problem).toContain('effective T10');
    expect(formula('wastewater-treatment', 'Organic Loading Rate').formula).toContain('process volume');
  });
  it('uses the calculated pipe volume and the stated utility return-to-service procedure', () => {
    const template = JSON.parse(readFileSync('scripts/game-templates/water-distribution.json', 'utf8'));
    const volume = template.tasks.find((t: any) => t.id === 'uswd-ladder-vol');
    expect(Number(volume.result.expected)).toBeCloseTo(0.785 * 500 * 7.48, 6);
    const process = template.tasks.find((t: any) => t.id === 'uswd-process-main');
    expect(process.correctOrder).toEqual(['c-flush', 'c-dis', 'c-final', 'c-samp', 'c-pass', 'c-serve']);
    expect(process.assumptions).toContain('approved utility procedure');
  });
});
