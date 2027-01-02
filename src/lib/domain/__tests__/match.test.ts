import { joinBlock } from '../access';
import { describe, expect, it } from 'vitest';
import { advance, nextAt } from '../advance';
import * as c from '../commands';
import type { Joiner, Match } from '../match';
import { eloOf } from '../level';
import { DAY_MS, HOUR, MINUTE, startOf } from '../time';
import { at, ctx, FOUR, match, person, SATURDAY, TEAMS, WIN } from './helpers';
import { isMyTurn, nextStepFor } from '@/lib/view/next-step';

const THU = '2026-12-24';
const FRI = '2026-12-25';
const now = at(FRI, '12:00');
const start = at(SATURDAY, '19:30');
const played = match(FOUR, { status: 'por_resultado', tickedAt: start });
const proposed = (): Match => c.propose(played, 'a', TEAMS, WIN, ctx(start + 2 * HOUR)).match;
const disputed = (): Match =>
  c.counterPropose(proposed(), 'c', TEAMS, [{ a: 4, b: 6 }], ctx(start + 3 * HOUR)).match;

describe('unirse', () => {
  const who: Joiner = { id: 'z', elo: eloOf(30), level: 30, gender: 'mujer' };
  const opts = { now, busyThatDay: false, hasLink: false };

  it('no deja que dos compañeros cierren un resultado cambiando las parejas', () => {
    const swapped = c.propose(played, 'a', { a: ['a', 'c'], b: ['b', 'd'] }, WIN, ctx(start + 2 * HOUR)).match;
    expect(() => c.confirm(swapped, 'b', ctx(start + 3 * HOUR))).toThrow(/otra persona/);
    expect(c.counterPropose(swapped, 'b', TEAMS, WIN, ctx(start + 3 * HOUR)).match.status).toBe('discutido');
    expect(c.confirm(swapped, 'd', ctx(start + 3 * HOUR, FOUR.map((id) => person(id)))).match.status).toBe('cerrado');
  });
  it('deja entrar a quien encaja', () => expect(joinBlock(match(), who, opts)).toBeNull());

  it('explica la primera razón que falle', () => {
    expect(joinBlock(match(), { ...who, elo: null }, opts)).toMatch(/cinco preguntas/);
    expect(joinBlock(match(['a'], { status: 'cancelado' }), who, opts)).toMatch(/ya no admite/);
    expect(joinBlock(match(), who, { ...opts, now: start })).toMatch(/ya no admite/);
    expect(joinBlock(match(FOUR), who, opts)).toMatch(/completar/);
    expect(joinBlock(match(), who, { ...opts, busyThatDay: true })).toMatch(/un turno por persona/);
    expect(joinBlock(match(['a'], { kind: 'masculino' }), who, opts)).toBe('Es un partido masculino.');
    expect(joinBlock(match(), { ...who, elo: eloOf(24), level: 24 }, opts))
      .toBe('Es para niveles de 2,5 a 3,5 y el tuyo es 2,4.');
  });

  it('en un privado pide el enlace y no mira nivel ni tipo', () => {
    const secret = match(['a'], { visibility: 'privado', kind: 'masculino', range: { min: 60, max: 70 } });
    expect(joinBlock(secret, who, opts)).toMatch(/enlace/);
    expect(joinBlock(secret, who, { ...opts, hasLink: true })).toBeNull();
  });

  it('avisa al resto y, con el cuarto, dice que ya son cuatro', () => {
    const three = c.join(match(['a', 'b']), 'c', 3, ctx(now));
    expect(three.notices.map((n) => n.to)).toEqual(['a', 'b']);
    const four = c.join(three.match, 'd', 4, ctx(now));
    expect(four.notices[0].text).toBe('Ya sois cuatro para el sábado 26, 19:30.');
    expect(() => c.join(four.match, 'e', 1, ctx(now))).toThrow(/completar/);
  });

  it('no permite ocupar una plaza cogida, repetir ni entrar tarde', () => {
    expect(() => c.join(match(), 'b', 1, ctx(now))).toThrow(/ocupar/);
    expect(() => c.join(match(), 'a', 2, ctx(now))).toThrow(/Ya estás/);
    expect(() => c.join(match(), 'b', 2, ctx(start))).toThrow();
  });

  it('permite cambiar de plaza', () => {
    expect(c.moveSeat(match(), 'a', 4, ctx(now)).match.players[0].seat).toBe(4);
  });
});

describe('bajas', () => {
  it('pasa la organización y el encargo a quien lleva más tiempo', () => {
    const out = c.leave(match(['a', 'b', 'c']), 'a', ctx(now));
    expect(out.match).toMatchObject({ organizerId: 'b', bookerId: 'b' });
    expect(out.notices.at(-1)).toMatchObject({ to: 'b', text: 'Ahora organizas tú el partido del sábado 26, 19:30.' });
  });

  it('cancela cuando no queda nadie', () => {
    expect(c.leave(match(), 'a', ctx(now)).match.status).toBe('cancelado');
  });

  it('si se va el titular, la pista vuelve a sin reservar', () => {
    const booked = c.setCourt(match(FOUR), 'a', 2, 'b', ctx(now)).match;
    const out = c.leave(booked, 'b', ctx(now));
    expect(out.match.court.state).toBe('sin_reservar');
    expect(out.notices[0].text).toMatch(/la reserva estaba a su nombre/);
    expect(out.notices.map((n) => n.to)).toEqual(['a', 'c', 'd']);
  });

  it('un administrador quita a un jugador con motivo', () => {
    const out = c.adminRemove(match(['a', 'b']), 'b', 'No es socio', ctx(now));
    expect(out.notices.map((n) => n.kind)).toEqual(['quitado', 'baja']);
    expect(out.notices[0].text).toMatch(/No es socio/);
  });
});

describe('pista', () => {
  it('no se puede apuntar hasta las 00:00 del día anterior', () => {
    expect(() => c.setCourt(match(), 'a', 2, 'a', ctx(at(THU, '23:59')))).toThrow('La reserva se abre el viernes 25 a las 00:00.');
    expect(() => c.noCourt(match(), 'a', ctx(at(THU, '23:59')))).toThrow();
    expect(c.setCourt(match(), 'a', 2, 'a', ctx(at(FRI, '00:00'))).match.court)
      .toEqual({ state: 'reservada', number: 2, holderId: 'a' });
  });

  it('solo la tocan los jugadores y con datos válidos', () => {
    expect(() => c.setCourt(match(), 'z', 2, 'a', ctx(now))).toThrow(/quienes juegan/);
    expect(() => c.setCourt(match(), 'a', 5, 'a', ctx(now))).toThrow(/1 a la 4/);
    expect(() => c.setCourt(match(), 'a', 2, 'z', ctx(now))).toThrow(/titular/);
  });

  it('sin pista, el organizador cambia la hora y se vuelve a empezar', () => {
    const none = c.noCourt(match(FOUR), 'b', ctx(now));
    expect(none.notices).toHaveLength(3);
    expect(none.match.court.state).toBe('no_conseguida');
    expect(() => c.changeTime(none.match, 'b', '18:00', ctx(now))).toThrow(/organiza/);
    const moved = c.changeTime(none.match, 'a', '18:00', ctx(now));
    expect(moved.match).toMatchObject({ time: '18:00', court: { state: 'sin_reservar' } });
    expect(moved.notices[0].text).toBe('El partido del sábado 26 pasa de las 19:30 a las 18:00. Si no te viene bien, date de baja.');
  });

  it('no cambia la hora con pista apuntada ni con menos de una hora', () => {
    const booked = c.setCourt(match(), 'a', 1, 'a', ctx(now)).match;
    expect(() => c.changeTime(booked, 'a', '18:00', ctx(now))).toThrow(/Quita primero/);
    expect(() => c.changeTime(match(), 'a', '18:00', ctx(at(SATURDAY, '17:01')))).toThrow(/menos de una hora/);
    expect(c.clearCourt(booked, 'a', ctx(now)).match.court.state).toBe('sin_reservar');
  });

  it('cambia de encargado', () => {
    const out = c.takeCharge(match(['a', 'b']), 'b', ctx(at(THU, '09:00')));
    expect(out.match.bookerId).toBe('b');
    expect(out.notices[0].to).toBe('a');
  });

  it('al cancelar recuerda que la reserva sigue viva', () => {
    const booked = c.setCourt(match(FOUR), 'a', 2, 'b', ctx(now)).match;
    const out = c.cancel(booked, 'a', null, false, ctx(now));
    expect(out.notices[0].text).toMatch(/La reserva sigue a nombre de B\. Se anula por teléfono/);
    expect(() => c.cancel(booked, 'b', null, false, ctx(now))).toThrow();
    expect(c.cancel(booked, 'admin', 'Lluvia', true, ctx(now)).notices).toHaveLength(4);
  });
});

describe('abrir a todos', () => {
  it('solo un privado con plazas y por su organizador', () => {
    const secret = match(['a', 'b'], { visibility: 'privado' });
    const range = { min: 20, max: 40 };
    expect(c.openToAll(secret, 'a', range, 'todos', ctx(now)).match).toMatchObject({ visibility: 'abierto', range });
    expect(() => c.openToAll(secret, 'b', range, 'todos', ctx(now))).toThrow();
    expect(() => c.openToAll(match(), 'a', range, 'todos', ctx(now))).toThrow();
  });
});

describe('resultado', () => {
  it('solo entre 60 minutos después del inicio y 7 días', () => {
    expect(() => c.propose(played, 'a', TEAMS, WIN, ctx(start + 59 * MINUTE))).toThrow(/a partir de las 20:30/);
    expect(c.propose(played, 'a', TEAMS, WIN, ctx(start + 60 * MINUTE)).match.status).toBe('propuesto');
    const late = advance(played, ctx(start + 7 * DAY_MS));
    expect(late?.match.status).toBe('sin_resultado');
    expect(() => c.propose(late?.match as Match, 'a', TEAMS, WIN, ctx(start + 7 * DAY_MS))).toThrow(/plazo/);
  });

  it('avisa a los rivales con su tanteo del derecho', () => {
    const out = c.propose(played, 'a', TEAMS, WIN, ctx(start + 2 * HOUR));
    expect(out.notices.map((n) => n.to)).toEqual(['c', 'd']);
    expect(out.notices[0].text).toBe('A. ha apuntado 4-6, 3-6. Confírmalo antes del lunes 28 a las 21:30.');
  });

  it('con las parejas cambiadas, no pide confirmar a quien era su pareja según las plazas', () => {
    const swapped = { a: ['a', 'c'], b: ['b', 'd'] } as const;
    const out = c.propose(played, 'a', swapped, WIN, ctx(start + 2 * HOUR));
    const text = (id: string) => out.notices.find((n) => n.to === id)?.text;
    expect(text('b')).toMatch(/con otras parejas\. Si no es correcto, dilo/);
    expect(text('d')).toMatch(/Confírmalo/);
    const now = start + 3 * HOUR;
    expect(nextStepFor(out.match, 'b', now, { join: null })).toMatchObject({ do: 'confirmar', accept: false });
    expect(nextStepFor(out.match, 'd', now, { join: null })).toMatchObject({ do: 'confirmar', accept: true });
    expect([isMyTurn(out.match, 'b', now), isMyTurn(out.match, 'd', now)]).toEqual([false, true]);
    expect(advance(out.match, ctx(start + 27 * HOUR))?.notices.map((n) => n.to)).toEqual(['d']);
    expect(c.counterPropose(out.match, 'b', TEAMS, WIN, ctx(now)).match.status).toBe('discutido');
  });

  it('confirma un rival, no la propia pareja', () => {
    expect(() => c.confirm(proposed(), 'b', ctx(start + 3 * HOUR))).toThrow(/no te toca/);
    const out = c.confirm(proposed(), 'c', ctx(start + 3 * HOUR, FOUR.map((id) => person(id))));
    expect(out.match.status).toBe('cerrado');
    expect(out.levels.map((l) => l.after)).toEqual([1216, 1216, 1184, 1184]);
    expect(out.notices).toHaveLength(4);
    expect(out.notices[0].text).toBe('Resultado confirmado: 6-4, 6-3. Tu nivel pasa de 3,00 a 3,08.');
    expect(() => c.confirm(out.match, 'd', ctx(start + 4 * HOUR))).toThrow();
  });

  it('rechaza parejas o tanteos imposibles y propuestas repetidas', () => {
    expect(() => c.propose(played, 'a', { a: ['a', 'a'], b: ['c', 'd'] }, WIN, ctx(start + 2 * HOUR))).toThrow(/parejas/);
    expect(() => c.propose(played, 'a', { a: ['a', 'z'], b: ['c', 'd'] }, WIN, ctx(start + 2 * HOUR))).toThrow(/parejas/);
    expect(() => c.propose(played, 'z', TEAMS, WIN, ctx(start + 2 * HOUR))).toThrow();
    expect(() => c.propose(proposed(), 'b', TEAMS, WIN, ctx(start + 3 * HOUR))).toThrow(/ya ha apuntado/);
  });

  it('sin respuesta en 48 h se confirma sola, con un único aviso a las 24 h', () => {
    const day1 = advance(proposed(), ctx(start + 26 * HOUR));
    expect(day1?.match.status).toBe('propuesto');
    expect(day1?.notices.map((n) => n.to)).toEqual(['c', 'd']);
    expect(advance(day1?.match as Match, ctx(start + 27 * HOUR))).toBeNull();
    expect(advance(day1?.match as Match, ctx(start + 50 * HOUR))).toMatchObject({ match: { status: 'cerrado' } });
  });

  it('una contrapropuesta sin respuesta va a revisión, nunca se confirma', () => {
    const out = advance(disputed(), ctx(start + 60 * HOUR));
    expect(out?.match.status).toBe('en_revision');
    expect(out?.levels).toEqual([]);
    expect(out?.notices.some((n) => n.to === 'admin')).toBe(true);
  });

  it('la pareja que propuso acepta o rechaza la otra versión', () => {
    expect(() => c.acceptCounter(disputed(), 'd', ctx(start + 4 * HOUR))).toThrow();
    const ok = c.acceptCounter(disputed(), 'b', ctx(start + 4 * HOUR));
    expect(ok.match.final?.sets).toEqual([{ a: 4, b: 6 }]);
    expect(c.rejectCounter(disputed(), 'a', ctx(start + 4 * HOUR)).match.status).toBe('en_revision');
  });

  it('decide un administrador que no haya jugado', () => {
    const review = c.rejectCounter(disputed(), 'a', ctx(start + 4 * HOUR)).match;
    expect(() => c.decide(review, 'c', 'primera', ctx(start + 5 * HOUR))).toThrow(/otro administrador/);
    expect(c.decide(review, 'admin', 'segunda', ctx(start + 5 * HOUR)).match.final?.by).toBe('c');
    expect(c.decide(review, 'admin', 'anular', ctx(start + 5 * HOUR)).match.status).toBe('sin_resultado');
    expect(advance(review, ctx(start + 15 * DAY_MS))?.match.status).toBe('sin_resultado');
  });

  it('un empate se cierra sin mover el nivel', () => {
    const tie = c.propose(played, 'a', TEAMS, [{ a: 6, b: 4 }, { a: 4, b: 6 }, { a: 3, b: 3 }], ctx(start + 2 * HOUR)).match;
    const out = c.confirm(tie, 'd', ctx(start + 3 * HOUR));
    expect(out.levels.every((l) => l.before === l.after)).toBe(true);
    expect(out.notices[0].text).toMatch(/Tu nivel no cambia/);
  });
});

describe('plazos', () => {
  it('avisa al encargado cuatro horas antes de abrirse la reserva', () => {
    const out = advance(match(['a', 'b']), ctx(at(THU, '20:05')));
    expect(out?.notices).toEqual([expect.objectContaining({ to: 'a', kind: 'reserva' })]);
    expect(advance(out?.match as Match, ctx(at(THU, '21:00')))).toBeNull();
  });

  it('el día antes dice la verdad según el estado', () => {
    const text = (m: Match) => advance({ ...m, tickedAt: now }, ctx(at(FRI, '20:00')))?.notices[0].text;
    expect(text(match(['a']))).toMatch(/aún falta gente/);
    expect(text(match(FOUR))).toMatch(/no hay ninguna pista apuntada/);
    expect(text(c.setCourt(match(FOUR), 'a', 3, 'a', ctx(now)).match)).toBe('Mañana juegas a las 19:30 en la pista 3.');
  });

  it('no manda recordatorios atrasados ni anteriores a la creación', () => {
    expect(advance(match(FOUR), ctx(at(SATURDAY, '10:00')))?.notices).toEqual([]);
    const late = match(['a'], { createdAt: at(FRI, '21:00'), tickedAt: at(FRI, '21:00') });
    expect(advance(late, ctx(at(FRI, '22:00')))).toBeNull();
  });

  it('a la hora, cancela si faltan jugadores y si no espera el resultado', () => {
    expect(advance(match(['a', 'b']), ctx(start))?.match).toMatchObject({ status: 'cancelado' });
    expect(advance(match(FOUR), ctx(start))?.match.status).toBe('por_resultado');
  });

  it('con todo parado, recupera varios plazos de golpe', () => {
    const out = advance(proposed(), ctx(start + 30 * DAY_MS));
    expect(out?.match.status).toBe('cerrado');
    expect(nextAt(out?.match as Match)).toBeNull();
  });

  it('todo estado no final tiene un próximo plazo', () => {
    const review = c.rejectCounter(disputed(), 'a', ctx(start + 4 * HOUR)).match;
    for (const m of [match(), played, proposed(), disputed(), review]) expect(nextAt(m)).toBeGreaterThan(0);
    expect(nextAt(match())).toBeLessThan(startOf(match()));
  });
});
