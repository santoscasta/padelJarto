import { describe, expect, it } from 'vitest';
import { at, FOUR, match, SATURDAY, TEAMS, WIN } from '@/lib/domain/__tests__/helpers';
import type { Match } from '@/lib/domain/match';
import type { Member } from '@/lib/store/types';
import { matchView, spokenPairs } from '../match-view';
import { isMyTurn, nextStepFor, shareHint, shareText, shareUrl } from '../next-step';

const person = (id: string, rated = 12): Member => ({
  id, status: 'aprobado', role: 'socio', firstName: 'Marta', lastName: 'Robles', memberNumber: '1', gender: 'mujer', email: 'x@example.com',
  elo: 1300, rated, played: 12, won: 3, mail: true, photo: null, reason: null, requestedAt: 0, decidedAt: 0,
});
const people = new Map([['a', person('a')], ['b', person('b', 2)], ['c', { ...person('c'), status: 'borrado' as const, firstName: null, elo: null }]]);
const four = [...FOUR];
const thursday = at('2026-12-24', '10:00');
const friday = at('2026-12-25', '10:00');
const step = (m: Match, me: string, now = thursday, block: string | null = null) => nextStepFor(m, me, now, { join: block });
const reserved = { state: 'reservada' as const, number: 2, holderId: 'a' };

describe('matchView', () => {
  it('nunca entrega apellidos, correo ni número salvo que se pida el nombre completo', () => {
    const json = JSON.stringify(matchView(match(['a', 'b']), people, 'z'));
    expect(json).toContain('Marta R.');
    expect(json).not.toMatch(/Robles|example\.com|memberNumber|mujer/);
    expect(JSON.stringify(matchView(match(['a']), people, 'a', true))).toContain('Marta Robles');
  });
  it('cuenta las parejas a un lector de pantalla', () => {
    expect(spokenPairs(matchView(match(['a', 'b', 'c']), people, 'a').seats)).toEqual([
      'Pareja 1: Tú, nivel 3,5; Marta R, nivel provisional 3,5.',
      'Pareja 2: Socio dado de baja, sin nivel; plaza libre.',
    ]);
  });
});

describe('nextStepFor', () => {
  it('fuera del partido: unirse o el motivo', () => {
    expect(step(match(['a']), 'z')).toEqual({ do: 'unirse' });
    expect(step(match(['a']), 'z', thursday, 'No puedes.')).toEqual({ do: 'bloqueado', text: 'No puedes.' });
  });
  it('dentro: compartir, esperar la reserva, apuntar pista o listo', () => {
    expect(step(match(['a']), 'a').do).toBe('compartir');
    expect(step(match(four), 'a')).toMatchObject({ do: 'nada', text: 'Grupo completo. La reserva se abre el viernes 25 a las 00:00.' });
    expect(step(match(four), 'a', friday).do).toBe('reservar-pista');
    expect(step(match(four), 'b', friday).do).toBe('apuntar-pista');
    expect(step(match(four, { court: reserved }), 'a', friday)).toMatchObject({ text: expect.stringContaining('Partido confirmado') });
  });
  it('sin pista conseguida, el organizador cambia la hora', () => {
    const m = match(['a', 'b'], { court: { state: 'no_conseguida', number: null, holderId: null } });
    expect(step(m, 'a', friday).do).toBe('cambiar-hora');
    expect(step(m, 'b', friday).do).toBe('compartir');
  });
  it('resultado: a cada pareja, lo suyo', () => {
    const played = at(SATURDAY, '21:10');
    const wait = match(four, { status: 'por_resultado' });
    expect(step(wait, 'a', at(SATURDAY, '20:00'))).toMatchObject({ text: 'Podrás apuntar el resultado a partir de las 20:30.' });
    expect(step(wait, 'a', played).do).toBe('resultado');
    const proposal = { by: 'a', at: played, teams: TEAMS, sets: WIN };
    const proposed = match(four, { status: 'propuesto', proposal });
    expect(step(proposed, 'c', played)).toEqual({ do: 'confirmar', accept: true, text: 'Si nadie responde antes del lunes 28 a las 21:10, se dará por confirmado.' });
    expect(step(proposed, 'b', played).do).toBe('nada');
    expect(step({ ...proposed, status: 'discutido', counter: { ...proposal, by: 'c' } }, 'b', played).do).toBe('responder');
  });
});

it('isMyTurn: encargado con reserva abierta, y resultado pendiente', () => {
  expect(isMyTurn(match(['a', 'b']), 'a', thursday)).toBe(false);
  expect(isMyTurn(match(['a', 'b']), 'a', friday)).toBe(true);
  expect(isMyTurn(match(['a', 'b']), 'b', friday)).toBe(false);
});

it('solo el enlace de quien juega lleva el pase', () => {
  const m = match(['a'], { code: 'secreto', range: { min: 30, max: 40 } });
  expect(shareUrl(m, 'https://x', true)).toBe('https://x/p/secreto');
  expect(shareUrl(m, 'https://x', false)).toBe(`https://x/p/${m.id}`);
  expect(shareHint(m, true)).toContain('no sea de ese nivel');
  expect(shareHint(match(['a'], { kind: 'femenino' }), true)).toContain('no cumpla las condiciones');
  expect([shareHint(m, false), shareHint(match(['a'], { visibility: 'privado' }), true)]).toEqual([null, null]);
});
it('shareText no lleva nombres y omite lo que no procede', () => {
  expect(shareText(match(['a', 'b', 'c'], { range: { min: 30, max: 40 }, court: reserved }), 'https://x/p/1', true))
    .toBe('🎾 ¡Nos falta una persona para jugar en el Náutico!\nSábado 26 de diciembre · 19:30–21:00\nNivel 3,0–4,0 · Pista reservada\n¿Te apuntas? https://x/p/1');
  const kept = ['x', 'y'].map((memberId) => ({ memberId, since: 0, until: 9e15 }));
  expect(shareText(match(['a'], { waiting: kept }), 'L', true)).toMatch(/^🎾 ¡Nos falta una persona/);
  expect(shareText(match(['a', 'b'], { kind: 'mixto', friendly: true }), 'L', false)).toMatch(/^🎾 ¡Faltan 2 personas .*\n.*\n.*Mixto · Amistoso · Pista por reservar\n/);
  expect(shareText(match(four, { visibility: 'privado' }), 'L', true)).toBe('🎾 Partido de pádel en el Náutico\nSábado 26 de diciembre · 19:30–21:00\nPista por reservar\nMíralo aquí: L');
});
