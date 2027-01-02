/** «Quiero jugar»: días sueltos en los que alguien quiere jugar. Dice cuánta gente hay, nunca quién: eso solo lo ve cada uno. */
import { BAND_IDS, bandName, bandOf, slotIn, type Wish } from '@/lib/domain/availability';
import { hasLead, RuleError } from '@/lib/domain/commands';
import { inRange, rangeAround } from '@/lib/domain/level';
import type { Match } from '@/lib/domain/match';
import { addDays, dayOf, dayShort, MAX_DAYS_AHEAD, type Clock, type Day } from '@/lib/domain/time';
import { turnsEndAt } from '@/lib/domain/waitlist';
import type { Member, Seeker } from '@/lib/store/types';
import type { Deps } from './deps';
import { inTurn } from './in-turn';
import { busyOn, createMatch, playable } from './matches';

const PLACES_TO_FILL = 3;
const COURTS_PER_HOUR = 4;
const TEXT_DAYS = 'Elige días de mañana a dentro de una semana.';
/** `people`: 0 mientras no lleguen a tres; con menos, el número podría señalar a alguien.
 * `hours`: a cuáles puede proponer el partido. Vacío si aún no hay tres personas más, o si ya juega ese día. */
export type WishView = Wish & Readonly<{ people: number; hours: ReadonlyArray<Clock>; playing: boolean }>;
type Player = Member & { elo: number };

/** De mañana a dentro de una semana: para hoy no da tiempo a guardar plazas y que contesten. */
export const wishDays = (now: number): ReadonlyArray<Day> => Array.from({ length: MAX_DAYS_AHEAD }, (_, i) => addDays(dayOf(now), i + 1));

/** Quién más podría jugar: nivel parecido, libre ese día, sin otra plaza guardada y sin silencios por medio. Antes, quien lo ha marcado. */
async function others(deps: Deps, me: Player, wish: Wish): Promise<ReadonlyArray<Member>> {
  const { social } = deps.store;
  const found = await social.seekers(slotIn(wish), wish.day, deps.now());
  const ids = found.map((f) => f.member.id);
  const [mine, theirs, held] = await Promise.all([
    social.mutes(me.id), social.mutedBy(me.id, ids), social.heldOn(wish.day),
  ]);
  const skip = new Set([me.id, ...mine, ...theirs, ...held]);
  const range = rangeAround(me.elo, 'parecido');
  const gap = ({ member }: Seeker) => Math.abs((member.elo as number) - me.elo);
  return found.filter(({ member }) => !skip.has(member.id) && inRange(member.elo as number, range))
    .toSorted((a, b) => Number(b.wished) - Number(a.wished) || gap(a) - gap(b)).map((f) => f.member);
}

async function hoursFor({ store, now }: Deps, { day, band }: Wish): Promise<ReadonlyArray<Clock>> {
  const [hours, taken] = await Promise.all([store.getHours(), store.courtsTaken(day)]);
  return hours.filter((time) => bandOf(time) === band && hasLead(day, time, now())
    && now() < turnsEndAt({ day, time }) && (taken[time] ?? []).length < COURTS_PER_HOUR);
}

async function look(deps: Deps, me: Player, wish: Wish): Promise<WishView> {
  if (await busyOn(deps, me.id, wish.day)) return { ...wish, people: 0, hours: [], playing: true };
  const people = (await others(deps, me, wish)).length;
  if (people < PLACES_TO_FILL) return { ...wish, people: 0, hours: [], playing: false };
  return { ...wish, people, hours: await hoursFor(deps, wish), playing: false };
}

/** Lo que ha marcado, con cuánta gente hay para cada franja. */
export async function wishesOf(deps: Deps, actor: string): Promise<ReadonlyArray<WishView>> {
  const me = await playable(deps, actor);
  return Promise.all((await deps.store.social.wishes(actor, wishDays(deps.now())[0])).map((w) => look(deps, me, w)));
}

/** Devuelve cuántas franjas tienen ya gente: lo está viendo, así que de esas no hará falta avisar. */
export async function saveWishes(deps: Deps, actor: string, wishes: ReadonlyArray<Wish>): Promise<number> {
  await playable(deps, actor);
  const days = wishDays(deps.now());
  if (wishes.some((w) => !days.includes(w.day) || !BAND_IDS.includes(w.band))) throw new RuleError(TEXT_DAYS);
  await deps.store.social.setWishes(actor, wishes);
  const ready = (await wishesOf(deps, actor)).filter((w) => w.hours.length > 0);
  await Promise.all(ready.map(({ day, band }) => deps.store.social.tellWish(actor, { day, band })));
  return ready.length;
}

/** Crea un partido abierto a esa hora y guarda plaza a tres personas. Nadie entra sin aceptar. */
export async function propose(deps: Deps, actor: string, day: Day, time: Clock): Promise<Match> {
  const me = await playable(deps, actor);
  if (!wishDays(deps.now()).includes(day)) throw new RuleError(TEXT_DAYS);
  // De una en una: dos propuestas a la vez guardarían plaza a las mismas personas.
  return inTurn(`proponer:${day}`, async () => {
    // Aunque la cancele: si no, podría llamar a tres personas nuevas cada vez.
    if (await deps.store.social.hasProposed(actor, day)) throw new RuleError('Ya has propuesto un partido para ese día. Puedes crear uno y compartirlo.');
    const people = await others(deps, me, { day, band: bandOf(time) });
    if (people.length < PLACES_TO_FILL) throw new RuleError('Ya no hay gente suficiente para esa hora. Prueba otra o crea un partido.');
    return createMatch(deps, actor, { day, time, visibility: 'abierto', range: 'parecido', kind: 'todos', court: null },
      null, people.slice(0, PLACES_TO_FILL).map((p) => p.id));
  });
}

async function tellIfReady(deps: Deps, { memberId, day, band }: Wish & Readonly<{ memberId: string }>): Promise<void> {
  const me = await deps.store.getMember(memberId);
  if (me?.status !== 'aprobado' || me.elo === null) return;
  const view = await look(deps, { ...me, elo: me.elo }, { day, band });
  if (view.hours.length === 0 || !(await deps.store.social.tellWish(memberId, { day, band }))) return;
  const text = `Ya hay gente de tu nivel para jugar el ${dayShort(day)} por la ${bandName(band)}. Elige la hora.`;
  await deps.store.addNotice({ to: memberId, kind: 'quiero', text, href: '/app/quiero', mail: true, push: { text, starts: null } }, false);
}

/** Avisa, una sola vez, a quien marcó un día en el que ya hay gente para cuatro. Uno que falle no detiene a los demás. */
export async function settleWishes(deps: Deps): Promise<void> {
  for (const wish of await deps.store.social.untoldWishes(wishDays(deps.now())[0])) {
    await tellIfReady(deps, wish).catch((e: unknown) => console.error('[quiero jugar]', e));
  }
}
