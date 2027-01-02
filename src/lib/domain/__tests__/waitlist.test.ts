import { describe, expect, it } from 'vitest';
import { joinBlock, waitBlock } from '../access';
import { advance, nextAt } from '../advance';
import { cancel, changeTime, invite, declineInvite, join, leave, stopWaiting, wait } from '../commands';
import type { Match, Waiter } from '../match';
import { addAwake, heldUntil, seatsFor } from '../waitlist';
import { at, ctx, FOUR, match } from './helpers';

const THU = at('2026-12-24', '12:00');
const full = (patch: Partial<Match> = {}) => match([...FOUR], { tickedAt: THU, ...patch });
const waiting = (ids: string[], patch: Partial<Match> = {}) => full({ waiting: ids.map((memberId) => ({ memberId, since: THU, until: null })), ...patch });
const joiner = (id: string) => ({ id, elo: 1200, level: 30, gender: 'nd' as const });
const opts = (now: number) => ({ now, busyThatDay: false, hasLink: false });

describe('lista de espera', () => {
  it('a dos días ofrece al primero, a las 2 h al segundo y después a cualquiera (11, 12)', () => {
    const first = leave(waiting(['e', 'f']), 'b', ctx(THU));
    expect(first.notices.filter((n) => n.kind === 'turno').map((n) => n.to)).toEqual(['e']);
    expect(heldUntil(first.match)).toBe(at('2026-12-24', '14:00'));
    expect(joinBlock(first.match, joiner('g'), opts(THU))).toBe('La plaza está guardada para otra persona hasta las 14:00.');
    expect(() => join(first.match, 'g', 2, ctx(THU))).toThrow('guardada');
    expect(joinBlock(first.match, joiner('e'), opts(THU))).toBeNull();

    const later = at('2026-12-24', '14:00');
    const second = advance(first.match, ctx(later));
    expect(second?.notices.map((n) => [n.to, n.kind])).toEqual([['e', 'turno_perdido'], ['f', 'turno']]);
    expect(joinBlock(second!.match, joiner('e'), opts(later))).toBe('Tu turno terminó a las 14:00.');

    const end = at('2026-12-24', '16:00');
    const open = advance(second!.match, ctx(end))!.match;
    expect([open.waiting, seatsFor(open, 'g')]).toEqual([[], 1]);
    expect(open.announceAt).toBe(at('2026-12-24', '16:10'));
  });

  it('una baja de noche espera a las 08:00 con turno corto; de madrugada para las 09:00 avisa a todos (13)', () => {
    const night = at('2026-12-25', '23:00');
    const evening = leave(waiting(['e', 'f']), 'b', ctx(night)).match;
    expect(heldUntil(evening)).toBe(at('2026-12-26', '08:30'));
    const early = leave(waiting(['e', 'f'], { time: '09:00' }), 'b', ctx(night));
    expect(early.notices.filter((n) => n.kind === 'plaza_libre').map((n) => n.to)).toEqual(['e', 'f']);
    expect(heldUntil(early.match)).toBeNull();
  });

  it('el turno de una baja nocturna sigue en pie hasta que vence (13)', () => {
    const night = at('2026-12-25', '23:00');
    const m = leave(waiting(['e', 'f']), 'b', ctx(night)).match;
    expect(advance(m, ctx(at('2026-12-26', '07:31')))?.match.waiting ?? m.waiting).toEqual(m.waiting);
    expect(joinBlock(m, joiner('e'), opts(at('2026-12-26', '08:20')))).toBeNull();
    const next = advance(m, ctx(at('2026-12-26', '08:30')))!;
    expect(next.match.waiting).toMatchObject([{ memberId: 'f', until: at('2026-12-26', '09:00') }]);
  });

  it('un turno del mismo día no se anula al momento', () => {
    const now = at('2026-12-26', '10:00');
    const m = leave(waiting(['e', 'f']), 'b', ctx(now)).match;
    const soon = advance(m, ctx(now + 60_000));
    expect((soon?.match ?? m).waiting[0].until).toBe(at('2026-12-26', '10:30'));
  });

  it('el turno no corre de noche', () => {
    expect(addAwake(at('2026-12-24', '21:30'), 2 * 3_600_000)).toBe(at('2026-12-25', '09:30'));
  });

  it('un turno abierto deja de valer a tres horas del partido', () => {
    const now = at('2026-12-26', '16:10');
    const m = leave(waiting(['e', 'f']), 'b', ctx(now)).match;
    expect(heldUntil(m)).toBe(at('2026-12-26', '16:40'));
    const out = advance(m, ctx(at('2026-12-26', '16:31')));
    expect(out?.notices.filter((n) => n.kind === 'plaza_libre').map((n) => n.to)).toEqual(['e', 'f']);
    expect(seatsFor(out!.match, 'g')).toBe(1);
  });

  it('decir que no pasa el turno; entrar limpia la espera; cancelar avisa y vacía', () => {
    const m = leave(waiting(['e', 'f']), 'b', ctx(THU)).match;
    expect(stopWaiting(m, 'e', ctx(THU)).notices.map((n) => n.to)).toEqual(['f']);
    expect(join(m, 'e', 2, ctx(THU)).match.waiting.map((w) => w.memberId)).toEqual(['f']);
    const gone = cancel(m, 'a', null, false, ctx(THU));
    expect(gone.match.waiting).toEqual([]);
    expect(gone.notices.map((n) => n.to)).toEqual(expect.arrayContaining(['e', 'f']));
  });

  it('dos plazas, dos turnos; al cambiar la hora vuelven a empezar', () => {
    const one = leave(waiting(['e', 'f', 'g']), 'b', ctx(THU)).match;
    const two = leave(one, 'c', ctx(THU)).match;
    expect(two.waiting.map((w) => w.until !== null)).toEqual([true, true, false]);
    const later = at('2026-12-24', '13:00');
    const moved = changeTime(two, 'a', '18:00', ctx(later)).match;
    expect(moved.waiting[0].until).toBe(at('2026-12-24', '15:00'));
  });

  it('explica por qué no se puede esperar', () => {
    const o = opts(THU);
    expect(waitBlock(full(), joiner('e'), o)).toBeNull();
    expect(waitBlock(full({ barred: ['e'] }), joiner('e'), o)).toBe('Este partido ya no admite jugadores.');
    expect(waitBlock(waiting(['1', '2', '3', '4', '5', '6']), joiner('e'), o)).toBe('El partido y la lista de espera están completos.');
    expect(waitBlock(match(['a']), joiner('e'), o)).toContain('plaza libre');
    expect(waitBlock(waiting(['e']), joiner('e'), o)).toContain('Ya estás');
    expect(wait(full(), 'e', ctx(THU)).match.waiting).toHaveLength(1);
  });
});

describe('plazas cubiertas por la lista de espera', () => {
  const held = (patch: Partial<Waiter>, m: Partial<Match> = {}) => join(match(['a', 'b', 'c'], {
    covered: 0, waiting: [{ memberId: 'e', since: THU, until: null, ...patch }], ...m,
  }), 'e', 4, ctx(THU)).match.covered;
  it('cuenta a quien esperaba, no a quien le guardaban la plaza', () => {
    expect([held({}), held({ by: 'a', until: THU + 3_600_000 })]).toEqual([1, 0]);
    expect(held({ since: 5, until: THU + 3_600_000 }, { proposedBy: 'a', createdAt: 5 })).toBe(0);
    expect(held({}, { waiting: [] })).toBe(0);
  });
  it('en los partidos de antes de contarlo sigue sin saberse', () => expect(held({}, { covered: undefined })).toBeUndefined());
});

describe('avísame', () => {
  const soon = THU + 600_000;
  const interested = [{ id: 'a', sound: true }, { id: 'x', sound: true }, { id: 'y', sound: false }];
  it('propone una sola vez, sin sonar a quien ya ha recibido bastantes', () => {
    const m = match(['a'], { tickedAt: THU, announceAt: soon });
    expect(nextAt(m)).toBe(soon);
    const out = advance(m, { ...ctx(soon), interested })!;
    expect(out.notices.map((n) => [n.to, n.push !== null])).toEqual([['x', true], ['y', false]]);
    expect(advance({ ...out.match, announceAt: soon }, { ...ctx(soon), interested })?.notices).toEqual([]);
  });
  it('no propone un partido completo, privado o cancelado (9)', () => {
    for (const m of [full({ announceAt: soon }), match(['a'], { tickedAt: THU, visibility: 'privado', announceAt: soon })]) {
      expect(advance(m, { ...ctx(soon), interested })?.notices).toEqual([]);
    }
    expect(cancel(match(['a'], { announceAt: soon }), 'a', null, false, ctx(THU)).match.announceAt).toBeNull();
  });
});

describe('invitaciones', () => {
  it('no avisa a quien ha silenciado, ni se le abre el partido (18)', () => {
    const { match: m, notices } = invite(match(['a'], { visibility: 'privado' }), 'a', ['x', 'y'], ['y'], ctx(THU));
    expect(notices.map((n) => n.to)).toEqual(['x']);
    expect(joinBlock(m, joiner('x'), opts(THU))).toBeNull();
    expect(joinBlock(m, joiner('y'), opts(THU))).toContain('enlace');
    expect(declineInvite(m, 'x', ctx(THU)).notices).toMatchObject([{ to: 'a', push: null }]);
    expect(declineInvite(m, 'y', ctx(THU)).match).toBe(m);
  });
  it('una invitación silenciada no impide que invite otra persona', () => {
    const muted = invite(match(['a', 'b']), 'a', ['x'], ['x'], ctx(THU)).match;
    const again = invite(muted, 'b', ['x'], [], ctx(THU));
    expect(again.notices.map((n) => n.to)).toEqual(['x']);
    expect(joinBlock({ ...again.match, visibility: 'privado' }, joiner('x'), opts(THU))).toBeNull();
    expect(() => invite(muted, 'a', ['x'], ['x'], ctx(THU))).toThrow('ya están invitadas');
  });
  it('no invita a una plaza guardada para otra persona', () => {
    const held = leave(waiting(['e']), 'b', ctx(THU)).match;
    expect(() => invite(held, 'a', ['x'], [], ctx(THU))).toThrow('guardada para otra persona');
  });
  it('tiene un máximo por partido y una por persona', () => {
    const ids = Array.from({ length: 8 }, (_, i) => `x${i}`);
    const m = invite(match(['a']), 'a', ids, [], ctx(THU)).match;
    expect(() => invite(m, 'a', ['z'], [], ctx(THU))).toThrow('8 personas');
    expect(() => invite(m, 'a', ['x1'], [], ctx(THU))).toThrow('ya están invitadas');
  });
});
