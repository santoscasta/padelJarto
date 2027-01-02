import { describe, expect, it } from 'vitest';
import { match } from '@/lib/domain/__tests__/helpers';
import type { Match } from '@/lib/domain/match';
import { HOUR, instant } from '@/lib/domain/time';
import type { Activity } from '@/lib/store/types';
import { durationText, indicators, NO_DATA, weeksFrom } from '../indicators';

// Sábado 30 de enero de 2027: cuatro semanas completas, del 28 de diciembre al 24 de enero.
const NOW = instant('2027-01-30', '12:00');
const FOUR = ['a', 'b', 'c', 'd'];
let n = 0;
function game(day: string, patch: Partial<Match> = {}, people = FOUR, hours = 2): Match {
  const createdAt = patch.createdAt ?? instant(day, '00:00');
  const m = match(people, { id: `m${n++}`, day, status: 'cerrado', ...patch, createdAt });
  return { ...m, players: m.players.map((p, i) => ({ ...p, joinedAt: createdAt + i * (hours / 3) * HOUR })) };
}
const view = (matches: ReadonlyArray<Match>, rest: Partial<Activity> = {}) =>
  indicators({ matches, approved: [], first: instant('2026-06-01', '00:00'), ...rest }, 4, NOW);
const find = (v: ReturnType<typeof view>, name: RegExp) => v.groups.flatMap((g) => g.items).find((i) => name.test(i.name));

describe('indicadores', () => {
  it('cuenta los resultados confirmados por semana y compara con las semanas anteriores', () => {
    const v = view([game('2026-12-28'), game('2027-01-24'), game('2027-01-20', { status: 'por_resultado' }), game('2027-01-25'), game('2026-12-27')]);
    expect(v.weekly.map((w) => w.count)).toEqual([1, 0, 0, 1]);
    expect(find(v, /confirmado/)).toMatchObject({ value: '2', detail: '1 más llegó a su hora sin resultado confirmado', before: '1' });
  });
  it('socios activos: personas distintas por semana, no partidos', () => {
    const v = view([game('2027-01-18'), game('2027-01-19'), game('2027-01-12', {}, ['a', 'b', 'c', 'e'])]);
    expect(find(v, /activos/)).toMatchObject({ value: '2', detail: '5 personas distintas en el periodo' });
  });
  it('llegan a cuatro y tiempo hasta serlo: sin cruces, y con pocos casos no da porcentaje', () => {
    const fixture = { competitionId: 'x', fixtureId: 'y', title: '', decisive: false, teams: { a: ['a', 'b'], b: ['c', 'd'] } } as const;
    const full = [1, 2, 3, 10, 50].map((h) => game('2027-01-12', {}, FOUR, h));
    const v = view([...full, game('2027-01-13', { status: 'cancelado' }, ['a']), game('2027-01-13', { fixture })]);
    expect(find(v, /Llegan/)).toMatchObject({ value: '83 %', detail: '5 de 6' });
    expect(find(v, /Tiempo/)?.value).toBe('3 h');
    expect(find(view(full.slice(0, 2)), /Llegan/)).toMatchObject({ value: NO_DATA, detail: '2 de 2' });
  });
  it('un dato que no se guardaba no es un cero', () => {
    expect(find(view([game('2027-01-12')]), /espera/)?.value).toBe(NO_DATA);
    expect(find(view([game('2027-01-12', { covered: 0 }), game('2027-01-13', { covered: 2 })]), /espera/)?.value).toBe('2');
    expect(find(view([game('2026-12-30', { createdAt: instant('2026-12-29', '10:00') })]), /coincidencia/)?.value).toBe(NO_DATA);
    expect(find(view([game('2027-01-12', { proposedBy: 'a' })]), /coincidencia/)?.value).toBe('1');
  });
  it('primera semana: deja fuera a quien aún no lleva siete días', () => {
    const at = instant('2027-01-11', '10:00');
    const approved = ['a', 'b', 'c', 'd', 'z'].map((id) => ({ id, at }));
    const v = indicators({ matches: [game('2027-01-15')], approved: [...approved, { id: 'y', at: instant('2027-01-24', '10:00') }], first: 0 }, 4, instant('2027-01-26', '10:00'));
    expect(find(v, /primera semana/)).toMatchObject({ value: '80 %', detail: '4 de 5' });
  });
  it('repiten: compara dos meses ya terminados', () => {
    const v = view([game('2026-11-10', {}, ['a', 'b', 'c', 'd']), game('2026-11-11', {}, ['e', 'f', 'g', 'h']), game('2026-12-10', {}, ['a', 'b', 'x', 'y'])]);
    expect(find(v, /Repiten en diciembre/)).toMatchObject({ value: '25 %', detail: '2 de 8', before: null });
  });
  it('completos sin pista: separa los que aún no se pueden reservar', () => {
    const open = { status: 'programado', court: { state: 'sin_reservar', number: null, holderId: null } } as const;
    expect(find(view([game('2027-01-31', open), game('2027-02-03', open), game('2027-01-31', open, ['a', 'b'])]), /sin pista/))
      .toMatchObject({ value: '1', detail: '1 más aún no se puede reservar' });
  });
  it('un club vacío o recién abierto no se compara con nada', () => {
    const v = view([], { first: null });
    expect(v.partial).toBe(true);
    expect(v.groups.flatMap((g) => g.items).every((i) => i.before === null)).toBe(true);
    expect(v.groups.slice(0, 2).flatMap((g) => g.items).every((i) => i.value === NO_DATA)).toBe(true);
    expect(v.weekly).toEqual([]);
  });
  it('con una app de una semana, la media es de esa semana', () => {
    const v = view([game('2027-01-20')], { first: instant('2027-01-19', '10:00') });
    expect([v.partial, v.weekly.length, find(v, /activos/)?.value]).toEqual([true, 1, '4']);
  });
  it('periodo y duraciones', () => {
    expect([weeksFrom('12'), weeksFrom('99'), weeksFrom(undefined)]).toEqual([12, 4, 4]);
    expect([durationText(30 * 60_000), durationText(5 * HOUR), durationText(60 * HOUR)]).toEqual(['30 min', '5 h', '2,5 días']);
  });
});
