import { beforeEach, describe, expect, it } from 'vitest';
import { eloOf } from '@/lib/domain/level';
import { instant } from '@/lib/domain/time';
import { MemoryStore } from '@/lib/store/memory-store';
import type { Member } from '@/lib/store/types';
import type { Deps } from '../deps';
import * as matches from '../matches';
import * as wishes from '../wishes';

let now: number;
let store: MemoryStore;
let deps: Deps;
const DAY = '2026-12-26';
const night = [{ day: DAY, band: 'noche' }] as const;
const member = (id: string, patch: Partial<Member> = {}): Member => ({
  id, status: 'aprobado', role: 'socio', firstName: id.toUpperCase(), lastName: 'Ejemplo', memberNumber: id, gender: 'nd', email: `${id}@example.com`,
  elo: 1200, rated: 10, played: 10, won: 5, mail: true, photo: null, reason: null, requestedAt: now, decidedAt: now, ...patch,
});
const kinds = async (id: string) => (await store.listNotices(id, 50)).map((n) => n.kind);
const wish = (...ids: string[]) => Promise.all(ids.map((id) => wishes.saveWishes(deps, id, night)));
const ready = async (id: string) => (await wishes.wishesOf(deps, id)).filter((w) => w.hours.length > 0);

beforeEach(async () => {
  now = instant('2026-12-24', '10:00');
  store = new MemoryStore(() => now);
  // El reloj avanza en cada lectura, como el de verdad.
  deps = { store, now: () => { now += 1; return now; }, adminEmails: [] };
  for (const id of ['a', 'b', 'c', 'd', 'e']) await store.insertMember(member(id));
});

describe('quiero jugar', () => {
  it('dos propuestas a la vez no guardan plaza a las mismas personas', async () => {
    await wish('a', 'b', 'c', 'd');
    const both = await Promise.allSettled([wishes.propose(deps, 'a', DAY, '19:30'), wishes.propose(deps, 'b', DAY, '21:00')]);
    expect(both.map((r) => r.status).toSorted()).toEqual(['fulfilled', 'rejected']);
  });
  it('con tres personas más deja elegir hora; con menos, no dice ni cuántas hay', async () => {
    await wish('a', 'b', 'c');
    expect(await wishes.wishesOf(deps, 'a')).toEqual([{ day: DAY, band: 'noche', people: 0, hours: [], playing: false }]);
    await wish('d');
    expect((await ready('a'))[0]).toMatchObject({ people: 3 });
    expect((await ready('a'))[0].hours).toContain('19:30');
  });
  it('cuenta también a quien tiene esa franja en «Avísame»', async () => {
    await wish('a', 'b', 'c');
    await store.social.setAvailability('d', { on: true, slots: ['5-noche'] });
    expect(await ready('a')).toHaveLength(1);
  });
  it('no cuenta a quien es de otro nivel, ya juega ese día o no quiere invitaciones tuyas', async () => {
    await store.insertMember(member('alto', { elo: eloOf(60) }));
    await store.insertMember(member('f'));
    await wish('a', 'b', 'c', 'd', 'e', 'f', 'alto');
    await matches.createMatch(deps, 'b', { day: DAY, time: '09:00', visibility: 'privado', range: 'parecido', kind: 'todos', court: null });
    await store.social.setMute('c', 'a', true);
    expect((await wishes.wishesOf(deps, 'a'))[0].people).toBe(3);
  });
  it('proponer crea un partido abierto y guarda plaza a tres, sin meter a nadie', async () => {
    await wish('a', 'b', 'c', 'd');
    const m = await wishes.propose(deps, 'a', DAY, '19:30');
    expect(m).toMatchObject({ visibility: 'abierto', time: '19:30' });
    expect(m.players.map((p) => p.memberId)).toEqual(['a']);
    expect(m.waiting.map((w) => w.memberId).toSorted()).toEqual(['b', 'c', 'd']);
    expect(await kinds('b')).toEqual(['turno']);
    const joined = await matches.joinMatch(deps, 'b', m.id, 2, null);
    // Le guardaban la plaza: no venía de la lista de espera.
    expect([joined.players.length, joined.covered]).toEqual([2, 0]);
  });
  it('una propuesta por persona y día, aunque la cancele', async () => {
    await wish('a', 'b', 'c', 'd');
    const m = await wishes.propose(deps, 'a', DAY, '19:30');
    await matches.cancelMatch(deps, 'a', m.id);
    await expect(wishes.propose(deps, 'a', DAY, '18:00')).rejects.toThrow('Ya has propuesto');
    expect(await ready('b')).toHaveLength(1);
  });
  it('quien tiene una plaza guardada ese día no cuenta para otra propuesta', async () => {
    await wish('a', 'b', 'c', 'd', 'e');
    await wishes.propose(deps, 'a', DAY, '19:30');
    const left = (await wishes.wishesOf(deps, 'e'))[0];
    expect(left).toMatchObject({ people: 0, hours: [] });
    await expect(wishes.propose(deps, 'e', DAY, '19:30')).rejects.toThrow('Ya no hay gente suficiente');
  });
  it('si alguien no puede, la plaza se ofrece a la quinta persona que también quería', async () => {
    await wish('a', 'b', 'c', 'd', 'e');
    const m = await wishes.propose(deps, 'a', DAY, '19:30');
    const { stopWaiting } = await import('../seats');
    const held = m.waiting[0].memberId;
    const spare = ['b', 'c', 'd', 'e'].find((id) => !m.waiting.some((w) => w.memberId === id)) as string;
    await stopWaiting(deps, held, m.id);
    now += 11 * 60_000;
    await matches.settleDue(deps);
    expect(await kinds(spare)).toEqual(['avisame']);
    expect(await kinds(held)).toEqual(['turno']);
  });
  it('avisa una sola vez cuando ya hay gente, y no a quien lo vio al guardar', async () => {
    await wish('a');
    await wishes.settleWishes(deps);
    expect(await kinds('a')).toEqual([]);
    await wish('b', 'c');
    await wish('d');
    await wishes.settleWishes(deps);
    await wishes.settleWishes(deps);
    expect(await kinds('a')).toEqual(['quiero']);
    expect(await kinds('d')).toEqual([]);
  });
  it('solo admite de mañana a dentro de una semana', async () => {
    await expect(wishes.saveWishes(deps, 'a', [{ day: '2026-12-24', band: 'noche' }])).rejects.toThrow('Elige días');
    await expect(wishes.saveWishes(deps, 'a', [{ day: '2027-01-02', band: 'noche' }])).rejects.toThrow('Elige días');
  });
});
