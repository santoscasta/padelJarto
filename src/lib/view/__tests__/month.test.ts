import { expect, it } from 'vitest';
import { match } from '@/lib/domain/__tests__/helpers';
import { instant } from '@/lib/domain/time';
import type { Member } from '@/lib/store/types';
import { monthView, partnersOf } from '../month';

const NOW = instant('2027-01-20', '12:00');
const won = (id: string, day: string, mate: string, rivals: readonly [string, string] = ['x', 'y'], organizerId = 'x') => match(['a', mate, ...rivals], {
  id, day, status: 'cerrado', organizerId, final: { by: 'a', at: 0, teams: { a: ['a', mate], b: rivals }, sets: [] },
});
const person = (id: string, status: Member['status'] = 'aprobado') => ({ id, status, firstName: id.toUpperCase(), lastName: 'Gil' }) as Member;

it('solo cuenta parejas de resultados confirmados de este mes', () => {
  const list = [won('1', '2027-01-03', 'b'), won('2', '2027-01-04', 'c', ['x', 'y'], 'a'), won('3', '2027-01-05', 'd'), won('4', '2026-12-30', 'e'), match(['a', 'f', 'g', 'h'], { id: '5', day: '2027-01-06', status: 'por_resultado' })];
  const v = monthView(list, 'a', NOW, [], []);
  expect(v.month).toBe('enero');
  expect(v.facts).toEqual(['Has jugado con tres parejas distintas este mes.', 'Has organizado un partido que se ha jugado.']);
});
it('sin partidos no inventa nada', () => {
  expect(monthView([], 'a', NOW, [], [])).toMatchObject({ facts: [], often: [] });
});
it('parejas habituales: ordenadas, desde dos partidos y sin quien ya no es socio', () => {
  const list = [won('1', '2027-01-03', 'b'), won('2', '2027-01-04', 'b'), won('3', '2026-12-05', 'c'), won('4', '2026-12-06', 'c'), won('5', '2026-12-07', 'c'), won('6', '2026-12-08', 'd')];
  const often = partnersOf(list, 'a');
  expect(often.map((o) => o.id)).toEqual(['c', 'b', 'd']);
  expect(monthView(list, 'a', NOW, often, [person('b'), person('c', 'borrado'), person('d')]).often).toEqual([{ name: 'B G.', times: '2 partidos' }]);
});
