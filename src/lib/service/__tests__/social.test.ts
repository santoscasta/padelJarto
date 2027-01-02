import { beforeEach, describe, expect, it } from 'vitest';
import { availabilityText, slotOf } from '@/lib/domain/availability';
import { eloOf } from '@/lib/domain/level';
import type { Seat } from '@/lib/domain/match';
import { instant } from '@/lib/domain/time';
import { MemoryStore } from '@/lib/store/memory-store';
import type { Member } from '@/lib/store/types';
import type { Deps } from '../deps';
import * as matches from '../matches';
import * as seats from '../seats';
import * as social from '../social';

let now: number;
let store: MemoryStore;
let deps: Deps;
const SAT = '2026-12-26';
const at = (day: string, clock: string) => { now = instant(day, clock); };
const member = (id: string, patch: Partial<Member> = {}): Member => ({
  id, status: 'aprobado', role: 'socio', firstName: id.toUpperCase(), lastName: 'Ejemplo', memberNumber: id, gender: 'nd', email: `${id}@example.com`,
  elo: 1200, rated: 10, played: 10, won: 5, mail: true, photo: null, reason: null, requestedAt: now, decidedAt: now, ...patch,
});
const input = (patch: Partial<matches.NewMatch> = {}): matches.NewMatch => ({
  day: SAT, time: '19:30', visibility: 'abierto', range: 'parecido', kind: 'todos', court: null, ...patch,
});
async function four(patch: Partial<matches.NewMatch> = {}) {
  const m = await matches.createMatch(deps, 'a', input(patch));
  for (const [i, id] of ['b', 'c', 'd'].entries()) await matches.joinMatch(deps, id, m.id, (i + 2) as Seat, m.code);
  return m;
}
const kinds = async (id: string) => (await store.listNotices(id, 50)).map((n) => n.kind);

beforeEach(async () => {
  at('2026-12-24', '10:00');
  store = new MemoryStore(() => now);
  deps = { store, now: () => now, adminEmails: ['admin@example.com'] };
  for (const id of ['a', 'b', 'c', 'd', 'e', 'f', 'admin']) await store.insertMember(member(id));
});

describe('avísame', () => {
  const night = { on: true, slots: ['5-noche'] } as const;
  it('avisa a quien le encaja la franja y el nivel, y no a quien ya juega ese día (7, 8)', async () => {
    await store.insertMember(member('alto', { elo: eloOf(50) }));
    for (const id of ['e', 'f', 'alto']) await social.setAvailability(deps, id, night);
    await matches.createMatch(deps, 'f', input({ visibility: 'privado', time: '09:00' }));
    await matches.createMatch(deps, 'a', input());
    now += 11 * 60_000;
    await matches.settleDue(deps);
    await matches.settleDue(deps);
    expect(await kinds('e')).toEqual(['avisame']);
    expect(await kinds('f')).toEqual([]);
    expect(await kinds('alto')).toEqual([]);
  });
  it('no avisa fuera de la franja ni de un privado en ella (7)', async () => {
    await social.setAvailability(deps, 'e', night);
    await matches.createMatch(deps, 'a', input({ time: '16:30' }));
    await matches.createMatch(deps, 'b', input({ visibility: 'privado' }));
    now += 11 * 60_000;
    await matches.settleDue(deps);
    expect(await kinds('e')).toEqual([]);
  });
  it('tres partidos a la vez suenan dos veces (10)', async () => {
    await social.setAvailability(deps, 'e', { on: true, slots: ['5-noche', '6-noche', '0-noche'] });
    for (const [id, day] of [['a', SAT], ['b', '2026-12-27'], ['c', '2026-12-28']]) await matches.createMatch(deps, id, input({ day }));
    await store.saveDevice('e', { endpoint: 'https://fcm.googleapis.com/x', p256dh: 'x', auth: 'x' });
    now += 11 * 60_000;
    await matches.settleDue(deps);
    expect(await kinds('e')).toHaveLength(3);
    expect(await store.claimPush(now, 20)).toHaveLength(2);
  });
  it('lo retenido de noche no suena si el partido se cancela antes (23)', async () => {
    at('2026-12-24', '23:00');
    await social.setAvailability(deps, 'e', night);
    await store.saveDevice('e', { endpoint: 'https://fcm.googleapis.com/x', p256dh: 'x', auth: 'x' });
    const m = await matches.createMatch(deps, 'a', input());
    now += 11 * 60_000;
    await matches.settleDue(deps);
    expect(await kinds('e')).toEqual(['avisame']);
    await matches.cancelMatch(deps, 'a', m.id);
    at('2026-12-25', '08:01');
    expect(await store.claimPush(now, 20)).toEqual([]);
  });
  it('pide una franja y resume lo marcado', async () => {
    await expect(social.setAvailability(deps, 'a', { on: true, slots: [] })).rejects.toThrow('Marca al menos una franja');
    expect(slotOf('2026-12-29', '19:30')).toBe('1-noche');
    expect(slotOf('2026-12-29', '16:30')).toBe('1-tarde');
    expect(availabilityText({ on: true, slots: ['5-manana', '1-noche'] })).toBe('Te avisamos: martes noche, sábado mañana');
    expect(availabilityText({ on: true, slots: ['5-manana', '1-noche', '2-tarde'] })).toBe('Te avisamos en 3 franjas');
  });
});

describe('espera', () => {
  it('quien juega otro partido ese día deja la lista, y una cuenta suspendida pasa el turno', async () => {
    const m = await four();
    await seats.waitForSeat(deps, 'e', m.id, null);
    await seats.waitForSeat(deps, 'f', m.id, null);
    await matches.leaveMatch(deps, 'b', m.id);
    await matches.leaveAll(deps, 'e', false);
    expect((await store.getMatch(m.id))?.waiting).toMatchObject([{ memberId: 'f' }]);
    await matches.createMatch(deps, 'f', input({ time: '12:00' }));
    expect((await store.getMatch(m.id))?.waiting).toEqual([]);
  });
});

describe('turnos a través del servicio', () => {
  it('sin la tarea en marcha, la plaza guardada se respeta y el turno vencido se aplica al entrar (12, 14)', async () => {
    const m = await four();
    await seats.waitForSeat(deps, 'e', m.id, null);
    await matches.leaveMatch(deps, 'b', m.id);
    await expect(matches.joinMatch(deps, 'f', m.id, 2, null)).rejects.toThrow('guardada para otra persona');
    now += 3 * 3_600_000;
    await expect(matches.joinMatch(deps, 'e', m.id, 2, null)).resolves.toBeDefined();
  });
  it('un suspendido con una invitación no recibe nada más del partido', async () => {
    await store.social.addCompanions('a', ['e']);
    const m = await matches.createMatch(deps, 'a', input({ invite: ['e'] }));
    await matches.leaveAll(deps, 'e', false);
    await matches.cancelMatch(deps, 'a', m.id);
    expect(await kinds('e')).toEqual(['invitacion']);
  });
});

describe('repetir y compañeros', () => {
  beforeEach(async () => { await four(); at(SAT, '21:30'); await matches.settleDue(deps); });
  const source = async () => (await store.listForMember('a'))[0];

  it('crea un privado con uno dentro y tres invitados, una sola vez (15, 16, 17)', async () => {
    at('2026-12-27', '10:00');
    const { id } = await source();
    const others = (actor: string) => ['a', 'b', 'c', 'd'].filter((x) => x !== actor);
    const again = (actor: string, invite = others(actor)) => matches.createMatch(deps, actor, input({ day: '2027-01-02', visibility: 'privado', repeatOf: id, invite }));
    await expect(again('a', ['e'])).rejects.toThrow('tus compañeros');
    const race = await Promise.allSettled([again('a'), again('b')]);
    expect(race.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const live = await store.social.repeatOf(id);
    expect([live?.players.length, live?.invites.length]).toEqual([1, 3]);
    const guest = live!.invites[0].memberId;
    await matches.joinMatch(deps, guest, live!.id, 2, null);
    await expect(matches.joinMatch(deps, 'e', live!.id, 3, null)).rejects.toThrow('No encontramos');
    await expect(again('e')).rejects.toThrow('No encontramos');
  });

  it('repetir no invita a nadie sin decirlo, ni arrastra pista, resultado ni enlace', async () => {
    at('2026-12-27', '10:00');
    const old = await source();
    const m = await matches.createMatch(deps, 'a', input({ day: '2027-01-02', visibility: 'privado', repeatOf: old.id }));
    expect(m).toMatchObject({ invites: [], court: { state: 'sin_reservar' }, proposal: null, final: null, waiting: [] });
    expect([m.players.length, m.code === old.code]).toEqual([1, false]);
  });

  it('solo guarda a quien ha jugado con uno, e invita sin delatar a quien silencia (18, 19)', async () => {
    await expect(social.saveCompanions(deps, 'a', ['e'])).rejects.toThrow('con los que hayas jugado');
    await social.saveCompanions(deps, 'a', ['b', 'c']);
    await store.social.setMute('b', 'a', true);
    at('2026-12-27', '10:00');
    const m = await matches.createMatch(deps, 'a', input({ day: '2026-12-30', invite: ['b', 'c'] }));
    expect(await kinds('c')).toContain('invitacion');
    expect(await kinds('b')).not.toContain('invitacion');
    await expect(seats.inviteCompanions(deps, 'a', m.id, ['e'])).rejects.toThrow('tus compañeros');
    await seats.declineInvite(deps, 'c', m.id);
    expect(await kinds('a')).toContain('invitacion_no');
    await expect(seats.declineInvite(deps, 'b', m.id)).rejects.toThrow('No encontramos');
  });

  it('el límite diario aguanta peticiones a la vez', async () => {
    const extra = Array.from({ length: 8 }, (_, i) => `y${i}`);
    for (const id of extra) await store.insertMember(member(id));
    await store.social.addCompanions('a', extra);
    at('2026-12-27', '10:00');
    const all = await Promise.allSettled(['28', '29', '30', '31'].map((d) =>
      matches.createMatch(deps, 'a', input({ day: `2026-12-${d}`, invite: extra }))));
    expect(all.filter((r) => r.status === 'fulfilled')).toHaveLength(2);
  });

  it('no invita a más de 20 al día', async () => {
    const extra = Array.from({ length: 9 }, (_, i) => `z${i}`);
    for (const id of extra) await store.insertMember(member(id));
    await store.social.addCompanions('a', extra);
    at('2026-12-27', '10:00');
    for (const day of ['2026-12-28', '2026-12-29']) await matches.createMatch(deps, 'a', input({ day, invite: extra.slice(0, 8) }));
    await expect(matches.createMatch(deps, 'a', input({ day: '2026-12-30', invite: extra.slice(0, 5) }))).rejects.toThrow('20 invitaciones');
  });
});

describe('ausencias', () => {
  it('cuenta partidos, no marcas, sin tocar partido ni nivel; caduca el plazo (20, 22)', async () => {
    const m = await four();
    at(SAT, '19:40');
    await matches.settleDue(deps);
    await expect(social.reportAbsences(deps, 'a', m.id, ['b'])).rejects.toThrow('El plazo');
    at(SAT, '19:46');
    const before = await store.getMatch(m.id);
    await social.reportAbsences(deps, 'a', m.id, ['b']);
    await social.reportAbsences(deps, 'c', m.id, ['b']);
    expect(await store.social.absencesOf(0, 'b')).toHaveLength(2);
    expect(await store.getMatch(m.id)).toEqual(before);
    await social.reportAbsences(deps, 'a', m.id, []);
    expect(await store.social.absencesOf(0, 'b')).toHaveLength(1);
    await expect(social.reportAbsences(deps, 'e', m.id, ['b'])).rejects.toThrow('No encontramos');
    await expect(social.dismissAbsence(deps, 'c', m.id, 'b')).rejects.toThrow('No puedes');
    await social.dismissAbsence(deps, 'admin', m.id, 'b');
    expect((await store.social.absencesOf(0, 'b'))[0].dismissed).toBe(true);
    at('2026-12-30', '10:00');
    await expect(social.reportAbsences(deps, 'a', m.id, ['b'])).rejects.toThrow('El plazo');
  });
  it('deshacer no revive lo que descartó un administrador', async () => {
    const m = await four();
    at(SAT, '20:00');
    await matches.settleDue(deps);
    await social.reportAbsences(deps, 'a', m.id, ['b']);
    await social.dismissAbsence(deps, 'admin', m.id, 'b');
    await social.reportAbsences(deps, 'a', m.id, []);
    await social.reportAbsences(deps, 'a', m.id, ['b']);
    expect((await store.social.absencesOf(0, 'b')).map((a) => a.dismissed)).toEqual([true]);
  });
  it('avisa a los administradores a la tercera', async () => {
    for (const n of [1, 2]) await store.social.reportAbsences(`viejo${n}`, 'c', ['b'], now - n * 86_400_000);
    const m = await four();
    at(SAT, '20:00');
    await matches.settleDue(deps);
    await social.reportAbsences(deps, 'a', m.id, Array.from({ length: 30 }, () => 'b'));
    await social.reportAbsences(deps, 'a', m.id, []);
    await social.reportAbsences(deps, 'c', m.id, ['b']);
    expect((await kinds('admin')).filter((k) => k === 'ausencias')).toHaveLength(1);
    expect(await kinds('b')).not.toContain('ausencias');
    await store.forget('b');
    expect(await kinds('admin')).not.toContain('ausencias');
  });
});
