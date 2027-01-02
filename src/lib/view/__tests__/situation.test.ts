import { describe, expect, it } from 'vitest';
import { at, FOUR, match } from '@/lib/domain/__tests__/helpers';
import type { CourtState, MatchStatus } from '@/lib/domain/match';
import { courtDuty, courtText, isConfirmed, occupancyOf, statusTag } from '../situation';

const court = (state: CourtState, number: number | null = null) => ({ state, number, holderId: number ? 'a' : null });
const before = at('2026-12-24', '20:00');
const open = at('2026-12-25', '00:00');
const waiting = [{ memberId: 'x', since: before, until: at('2026-12-25', '13:00') }];

describe('los jugadores y la pista se cuentan por separado', () => {
  it.each([
    [['a', 'b', 'c'], court('reservada', 2), 'Falta 1 jugador', 'Pista 2 reservada', false],
    [['a', 'b'], court('sin_reservar'), 'Faltan 2 jugadores', 'Falta pista', false],
    [FOUR, court('sin_reservar'), 'Grupo completo', 'Falta pista', false],
    [FOUR, court('no_conseguida'), 'Grupo completo', 'No hay pista', false],
    [FOUR, court('reservada', 3), 'Partido confirmado', 'Pista 3 reservada', true],
    [['a'], court('no_conseguida'), 'Faltan 3 jugadores', 'No hay pista', false],
  ] as const)('%j con %j', (players, state, tag, where, confirmed) => {
    const m = match([...players], { court: state });
    expect([statusTag(m, 'z').text, courtText(m.court.state, m.court.number), isConfirmed(m)]).toEqual([tag, where, confirmed]);
  });

  it('solo cuatro jugadores con pista dan un partido confirmado', () => {
    for (const n of [1, 2, 3, 4]) for (const state of ['sin_reservar', 'reservada', 'no_conseguida'] as const) {
      const m = match(FOUR.slice(0, n), { court: court(state, state === 'reservada' ? 1 : null) });
      const sure = n === 4 && state === 'reservada';
      expect(isConfirmed(m)).toBe(sure);
      expect(statusTag(m, 'z').text === 'Partido confirmado').toBe(sure);
    }
  });

  it('si alguien se va o se pierde la pista, deja de estar confirmado', () => {
    const sure = match([...FOUR], { court: court('reservada', 2) });
    expect(statusTag({ ...sure, players: sure.players.slice(1) }, 'z').text).toBe('Falta 1 jugador');
    expect(statusTag({ ...sure, court: court('sin_reservar') }, 'z').text).toBe('Grupo completo');
  });

  it('una plaza guardada no está libre para los demás', () => {
    const m = match(['a', 'b', 'c'], { waiting });
    expect(occupancyOf(m).state).toBe('guardadas');
    expect(statusTag(m, 'z').text).toBe('Esperando respuesta');
    expect(statusTag(m, 'x').text).toBe('Falta 1 jugador');
  });

  it.each([['cancelado', 'Cancelado'], ['cerrado', 'Terminado'], ['sin_resultado', 'Sin resultado']] as ReadonlyArray<[MatchStatus, string]>)(
    'el estado final %s manda sobre plazas y pista', (status, text) => {
      const m = match(['a', 'b'], { status, court: court('reservada', 2) });
      expect(statusTag(m, 'z').text).toBe(text);
      expect(isConfirmed(m)).toBe(false);
      expect(courtDuty(m, 'a', 'Ana P.', open)).toBeNull();
    });
});

describe('a quién le toca la pista', () => {
  const m = match([...FOUR], { bookerId: 'a' });
  it('antes de abrirse dice cuándo se puede', () => {
    expect(courtDuty(m, 'a', 'Ana P.', before)).toEqual({ mine: true, now: false, text: 'Te encargas de la pista', opens: 'La reserva se abre el viernes 25 a las 00:00' });
    expect(courtDuty(m, 'b', 'Ana P.', before)).toMatchObject({ mine: false, text: 'Se encarga Ana P.' });
  });
  it('justo a medianoche ya le toca', () => {
    expect(courtDuty(m, 'a', 'Ana P.', open - 1)?.now).toBe(false);
    expect(courtDuty(m, 'a', 'Ana P.', open)).toEqual({ mine: true, now: true, text: 'Te toca reservar', opens: null });
  });
  it('al cambiar de responsable, cambia a quién se le pide', () => {
    expect(courtDuty({ ...m, bookerId: 'b' }, 'a', 'Luis V.', open)).toMatchObject({ mine: false, text: 'Se encarga Luis V.' });
  });
  it('con la pista apuntada ya no le toca a nadie', () => {
    expect(courtDuty({ ...m, court: court('reservada', 2) }, 'a', 'Ana P.', open)).toBeNull();
  });
  it('a quien no juega no se le dice quién reserva', () => {
    expect(courtDuty(m, 'z', 'Ana P.', open)).toBeNull();
  });
});
