import { expect, it } from 'vitest';
import { at, FOUR, match, SATURDAY, TEAMS } from '@/lib/domain/__tests__/helpers';
import { joinPair } from '@/lib/domain/commands';
import type { Match } from '@/lib/domain/match';
import type { Member } from '@/lib/store/types';
import { previewOf } from '../preview';

const person = (id: string, elo: number | null, rated: number): Member => ({
  id, status: 'aprobado', role: 'socio', firstName: 'Secreta', lastName: 'Oculta', memberNumber: '1', gender: 'mujer', email: 'secreto@example.com',
  elo, rated, played: rated, won: 0, mail: true, photo: 'secreta', reason: null, requestedAt: 0, decidedAt: 0,
});
const people = new Map([['ana-id', person('ana-id', 1380, 12)], ['bea-id', person('bea-id', 1520, 2)], ['cris-id', person('cris-id', null, 0)]]);
const now = at('2026-12-24', '10:00');
const reserved = { state: 'reservada', number: 2, holderId: 'a' } as const;

it('la vista previa dice cuándo es, qué falta y qué plazas quedan, con las iniciales y el nivel de cada uno, sin nombres', () => {
  const p = previewOf(match(['ana-id', 'bea-id', 'cris-id'], { court: reserved }), people, now);
  expect(p).toEqual({
    title: 'Sábado 26 a las 19:30 · Falta 1 jugador', details: ['Nivel 2,5–3,5', 'Puntuable', 'Pista 2 reservada'],
    day: 'Sábado 26', time: '19:30', end: '21:00', tag: { text: 'Falta 1 jugador', tone: 'oro' },
    seats: [{ state: 'ocupada', text: '3,9', initials: 'SO' }, { state: 'ocupada', text: '≈4,6', initials: 'SO' }, { state: 'ocupada', text: '', initials: 'SO' }, { state: 'libre', text: 'Libre' }],
  });
  expect(JSON.stringify(p)).not.toMatch(/ana|bea|cris|Secret|Ocult/i);
});
it('en un mixto dice para quién es la plaza, y de uno privado no cuenta nada', () => {
  expect(previewOf(match(['a'], { kind: 'mixto' }), people, now)?.seats.map((x) => x.text)).toEqual(['', 'Hombre', 'Mujer', 'Hombre']);
  expect(previewOf(match(['a'], { visibility: 'privado', friendly: true }), people, now)).toBeNull();
});
it('completo se dice, y una plaza guardada no sale como libre', () => {
  expect(previewOf(match(FOUR), people, now)?.title).toBe('Sábado 26 a las 19:30 · Grupo completo');
  const held = match(['a', 'b', 'c'], { waiting: [{ memberId: 'x', since: now, until: now + 3_600_000 }] });
  expect(previewOf(held, people, now)).toMatchObject({ tag: { text: 'Esperando respuesta' }, seats: [{}, {}, {}, { state: 'guardada' }] });
});
it('distingue la plaza guardada a una pareja de la que sigue libre, también en un mixto', () => {
  const ctx = { now, admins: [], person: (id: string) => ({ id, name: id, elo: 1200, rated: 10, gender: id === 'b' ? 'mujer' as const : 'hombre' as const }) };
  const states = (m: Match) => previewOf(m, people, now)?.seats.map((x) => x.state);
  expect(states(joinPair(match(['a']), 'b', 3, 'c', ctx).match)).toEqual(['ocupada', 'libre', 'ocupada', 'guardada']);
  const waiting = [{ memberId: 'x', since: now, until: now + 3_600_000 }];
  expect(states(match(['a', 'b'], { waiting }))).toEqual(['ocupada', 'ocupada', 'libre', 'guardada']);
  expect(states(match(['a', 'b'], { kind: 'mixto', waiting: [{ ...waiting[0], gender: 'mujer' }] }))).toEqual(['ocupada', 'ocupada', 'guardada', 'libre']);
});
it('si ya ha empezado, se canceló o es de un torneo, se queda la imagen de siempre', () => {
  expect(previewOf(match(FOUR), people, at(SATURDAY, '19:30'))).toBeNull();
  expect(previewOf(match(['a'], { status: 'cancelado' }), people, now)).toBeNull();
  const fixture = { competitionId: 'x', fixtureId: 'y', title: 'Liga', decisive: false, teams: TEAMS };
  expect(previewOf(match(['a'], { fixture }), people, now)).toBeNull();
});
