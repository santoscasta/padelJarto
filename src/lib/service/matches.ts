/** Casos de uso del partido: leen, ponen al día los plazos, aplican la orden y guardan. */
import { randomBytes, randomUUID } from 'node:crypto';
import { advance, type Ctx, type Person } from '@/lib/domain/advance';
import * as cmd from '@/lib/domain/commands';
import { isLinked, joinBlock } from '@/lib/domain/access';
import { seatInFixture } from '@/lib/domain/fixture-match';
import { slotOf } from '@/lib/domain/availability';
import { arrangeSeats as arrange, type Positions } from '@/lib/domain/positions';
import * as conditions from '@/lib/domain/conditions';
import { ELO_MIN, inRange, levelOf, rangeAround, type RangeKind } from '@/lib/domain/level';
import {
  isPlayer, kindFits, NO_EXTRA, SEATS, seatFits, TEXT_DAY_TAKEN, TEXT_NO_LEVEL,
  type FixtureRef, type Match, type MatchKind, type Outcome, type Seat, type Teams, type Visibility,
} from '@/lib/domain/match';
import { turnLimit } from '@/lib/domain/notice-push';
import { notify, when } from '@/lib/domain/notices';
import type { SetScore } from '@/lib/domain/score';
import { ANNOUNCE_DELAY_MS, canHold, holdSeats, seatsFor } from '@/lib/domain/waitlist';
import { addDays, bookingOpensAt, dayOf, instant, isDay, MAX_DAYS_AHEAD, momentText, type Clock, type Day } from '@/lib/domain/time';
import type { CommitResult, Member } from '@/lib/store/types';
import { followFixture, leaveCompetitions, settleCompetitions } from './competitions';
import { inTurn } from './in-turn';
import { checkInvitees, checkMate, invitableIds, repeatInvitees, stopWaitingThatDay } from './seats';
import { hushLeavers } from './chat';
import { NotFoundError, shortName, staffFor, TEXT_NO_MATCH, type Deps } from './deps';

const { RuleError } = cmd;
const MAX_TRIES = 5;
const DUE_BATCH = 50;
export const TEXT_BUSY = 'Alguien ha cambiado el partido a la vez. Inténtalo otra vez.';
export const TEXT_COURTS_FULL = 'Las 4 pistas están ocupadas a esa hora. Elige otra.';

const MAX_HEARD_PER_DAY = 2;
/** A quién proponer el partido, solo cuando toca hacerlo. */
async function interestedIn(deps: Deps, m: Match): Promise<Ctx['interested']> {
  const now = deps.now();
  if (m.announceAt === null || m.announceAt > now) return [];
  const found = await deps.store.social.seekers(slotOf(m.day, m.time), m.day, instant(dayOf(now), '00:00'));
  return found
    .filter(({ member }) => inRange(member.elo as number, m.range) && kindFits(m.kind, member.gender)
      && seatsFor(m, member.id, member.gender) > 0)
    .map(({ member, heard }) => ({ id: member.id, sound: heard < MAX_HEARD_PER_DAY }));
}

async function contextFor(deps: Deps, m: Match, extra: ReadonlyArray<string> = []): Promise<Ctx> {
  const [people, reviewers, interested] = await Promise.all([
    deps.store.getMembers([...m.players.map((p) => p.memberId), ...extra]),
    staffFor(deps, 'resultados'),
    interestedIn(deps, m),
  ]);
  const byId = new Map(people.map((p) => [p.id, p]));
  const person = (id: string): Person => {
    const p = byId.get(id);
    return { id, name: shortName(p), elo: p?.elo ?? ELO_MIN, rated: p?.rated ?? 0, gender: p?.gender ?? 'nd' };
  };
  return { now: deps.now(), person, admins: reviewers.map((a) => a.id), interested };
}

/** Guarda el partido y, si es de un cruce, se lo cuenta a su competición. */
async function save(deps: Deps, before: Match, out: Outcome, actor: string | null): Promise<CommitResult> {
  const result = await deps.store.commit({ ...out, expected: before.version });
  if (result === 'ok') await hushLeavers(deps, before, out.match);
  if (result === 'ok' && out.match.fixture) await followFixture(deps, out.match, actor);
  return result;
}

function explain(result: CommitResult, m: Match): never {
  if (result === 'dia_ocupado') throw new RuleError(TEXT_DAY_TAKEN);
  if (result === 'ya_repetido') throw new RuleError('Ya se ha repetido este partido.');
  if (result === 'pista_ocupada') {
    throw new RuleError(`La pista ${m.court.number} ya está apuntada en otro partido a las ${m.time}. Revisa el número.`);
  }
  throw new RuleError(TEXT_BUSY);
}

/** Aplica lo vencido de un partido. Si otro se adelanta, vuelve a leer. */
export async function settle(deps: Deps, start: Match): Promise<Match> {
  let match = start;
  for (let i = 0; i < MAX_TRIES; i += 1) {
    const out = advance(match, await contextFor(deps, match));
    if (!out) return match;
    await save(deps, match, out, null);
    match = (await deps.store.getMatch(match.id)) ?? match;
  }
  return match;
}

/** Pone al día los partidos y las competiciones con algo vencido. Uno que falle no detiene a los demás. */
export async function settleDue(deps: Deps): Promise<number> {
  const due = await deps.store.listDue(deps.now(), DUE_BATCH);
  const logged = (m: Match) => settle(deps, m).catch((e: unknown) => console.error('[plazos]', e));
  const announcing = due.filter((m) => m.announceAt !== null && m.announceAt <= deps.now());
  await Promise.all(due.filter((m) => !announcing.includes(m)).map(logged));
  // De uno en uno: cada propuesta cuenta las que esa persona ya ha recibido hoy.
  for (const m of announcing) await logged(m);
  return due.length + await settleCompetitions(deps);
}

export async function command(
  deps: Deps, matchId: string, actorId: string | null, run: (m: Match, ctx: Ctx) => Outcome | Promise<Outcome>,
): Promise<Match> {
  for (let i = 0; i < MAX_TRIES; i += 1) {
    const found = await deps.store.getMatch(matchId);
    if (!found) throw new NotFoundError(TEXT_NO_MATCH);
    const match = await settle(deps, found);
    const out = await run(match, await contextFor(deps, match, actorId ? [actorId] : []));
    if (out.match === match) return match;
    const result = await save(deps, match, out, actorId);
    if (result === 'ok') return out.match;
    if (result !== 'conflicto') explain(result, out.match);
  }
  throw new RuleError(TEXT_BUSY);
}

/** Órdenes que solo dependen de ser jugador; el dominio comprueba el papel. */
export async function asPlayer(deps: Deps, matchId: string, actor: string, run: (m: Match, ctx: Ctx) => Outcome | Promise<Outcome>) {
  return command(deps, matchId, actor, (m, ctx) => {
    if (!isPlayer(m, actor)) throw new NotFoundError(TEXT_NO_MATCH);
    return run(m, ctx);
  });
}

export async function playable(deps: Deps, id: string): Promise<Member & { elo: number }> {
  const member = await deps.store.getMember(id);
  if (member?.status !== 'aprobado') throw new NotFoundError(TEXT_NO_MATCH);
  if (member.elo === null) throw new RuleError(TEXT_NO_LEVEL);
  return member as Member & { elo: number };
}

/** El partido de un cruce solo lo ven sus cuatro y quien revisa resultados, ni siquiera con el enlace. */
export const canSee = (m: Match, viewer: { id: string; seesAll: boolean }, code?: string | null): boolean =>
  viewer.seesAll || isLinked(m, viewer.id) || (!m.fixture && (m.visibility === 'abierto' || (Boolean(code) && code === m.code)));

export type NewMatch = Readonly<{
  day: Day;
  time: Clock;
  visibility: Visibility;
  range: RangeKind;
  kind: MatchKind;
  court: number | null;
  /** Amistoso: no mueve el nivel. */
  friendly?: boolean;
  /** Partido que se repite. Solo se invita a quien diga `invite`, y tiene que haber jugado ese partido. */
  repeatOf?: string | null;
  invite?: ReadonlyArray<string>;
}>;

async function assertHour(deps: Deps, day: Day, time: Clock): Promise<void> {
  if (!(await deps.store.getHours()).includes(time)) throw new RuleError('Elige una hora de la lista.');
  if (!cmd.hasLead(day, time, deps.now())) throw new RuleError(cmd.TEXT_TOO_SOON);
  if (((await deps.store.courtsTaken(day))[time] ?? []).length >= 4) throw new RuleError(TEXT_COURTS_FULL);
}

export const busyOn = async (deps: Deps, memberId: string, day: Day, except?: string): Promise<boolean> =>
  (await deps.store.listForMember(memberId)).some((m) => m.day === day && m.id !== except);

async function withInvites(deps: Deps, actor: string, m: Match, { repeatOf, invite = [] }: NewMatch): Promise<Outcome> {
  const repeated = repeatOf ? (await repeatInvitees(deps, actor, repeatOf)).map((p) => p.id) : [];
  const ids = invite;
  if (ids.length === 0) return { match: m, notices: [], levels: [] };
  const allowed = repeatOf ? repeated : await invitableIds(deps, actor);
  const muted = await checkInvitees(deps, actor, m, ids, allowed);
  return cmd.invite(m, actor, ids, muted, await contextFor(deps, m));
}

function draftOf(me: Member & { elo: number }, input: NewMatch, fixture: FixtureRef | null, now: number): Match {
  const open = input.visibility === 'abierto';
  const kind: MatchKind = open ? input.kind : 'todos';
  const seat = fixture ? seatInFixture(fixture.teams, me.id) : SEATS.find((s) => seatFits(kind, s, me.gender)) ?? 1;
  return {
    ...NO_EXTRA, known: [me.id], covered: 0, announceAt: open ? now + ANNOUNCE_DELAY_MS : null, repeatOf: input.repeatOf ?? null, fixture,
    friendly: !fixture && (input.friendly ?? false),
    id: randomUUID(), code: randomBytes(12).toString('base64url'), day: input.day, time: input.time,
    visibility: input.visibility,
    range: rangeAround(me.elo, open ? input.range : 'cualquiera'), kind,
    organizerId: me.id, bookerId: me.id,
    players: [{ memberId: me.id, seat, joinedAt: now }],
    court: input.court === null
      ? { state: 'sin_reservar', number: null, holderId: null }
      : { state: 'reservada', number: input.court, holderId: me.id },
    status: 'programado', proposal: null, counter: null, final: null, reviewAt: null, reason: null,
    createdAt: now, tickedAt: now, version: 1,
  };
}

/** Guarda plaza a quienes buscaban ese día y se lo dice. */
async function withHeld(deps: Deps, out: Outcome, ids: ReadonlyArray<string>): Promise<Outcome> {
  if (ids.length === 0) return out;
  // El mismo instante en que se crea: así se distingue, al entrar, a quien se le guardó plaza de quien esperaba.
  const now = out.match.createdAt;
  if (!canHold(out.match, now)) throw new RuleError(`${cmd.TEXT_TOO_LATE_TO_HOLD} Crea el partido y comparte el enlace.`);
  const people = await deps.store.getMembers(ids);
  const match: Match = { ...holdSeats(out.match, people, now), proposedBy: out.match.organizerId };
  const text = `Sale un partido para ti el ${when(match)} y te guardamos una plaza. Contesta antes ${turnLimit(match.waiting[0].until ?? 0)}.`;
  return { ...out, match, notices: [...out.notices, ...notify(match, people.map((p) => p.id), 'turno', text, true)] };
}

/** `fixture` y `hold` los pone el servidor, nunca el navegador: el cruce, y a quién se le guarda plaza. */
export async function createMatch(
  deps: Deps, actor: string, input: NewMatch, fixture: FixtureRef | null = null, hold: ReadonlyArray<string> = [],
): Promise<Match> {
  const me = await playable(deps, actor);
  const now = deps.now();
  const today = dayOf(now);
  if (!isDay(input.day) || input.day < today || input.day > addDays(today, MAX_DAYS_AHEAD)) {
    throw new RuleError('Elige un día entre hoy y dentro de una semana.');
  }
  await assertHour(deps, input.day, input.time);
  if (input.visibility === 'abierto' && !kindFits(input.kind, me.gender)) throw new RuleError('No puedes crear un partido de ese tipo.');
  if (await busyOn(deps, actor, input.day)) throw new RuleError('Ya tienes un partido ese día. Elige otro.');
  if (input.court !== null && now < bookingOpensAt(input.day)) {
    throw new RuleError(`La reserva se abre el ${momentText(bookingOpensAt(input.day))}.`);
  }
  const { match, result } = await inTurn(`invitar:${actor}`, async () => {
    const out = await withHeld(deps, await withInvites(deps, actor, draftOf(me, input, fixture, now), input), hold);
    return { match: out.match, result: await deps.store.commit({ ...out, expected: null, levels: [] }) };
  });
  if (result !== 'ok') return explain(result, match);
  await stopWaitingThatDay(deps, actor, match);
  return match;
}

export async function joinMatch(deps: Deps, actor: string, matchId: string, seat: Seat, code: string | null, mate: string | null = null): Promise<Match> {
  const me = await playable(deps, actor);
  const join = () => command(deps, matchId, actor, async (m, ctx) => {
    if (!canSee(m, { id: actor, seesAll: false }, code)) throw new NotFoundError(TEXT_NO_MATCH);
    if (!isPlayer(m, actor)) {
      const block = joinBlock(m, { id: actor, elo: me.elo, level: levelOf(me.elo), gender: me.gender }, {
        now: ctx.now, busyThatDay: await busyOn(deps, actor, m.day, m.id), hasLink: code === m.code,
      });
      if (block) throw new RuleError(block);
    }
    if (!mate) return cmd.join(m, actor, seat, ctx);
    const muted = await checkMate(deps, actor, m, mate);
    return cmd.joinPair(m, actor, seat, mate, await contextFor(deps, m, [actor, mate]), muted);
  });
  // Con pareja cuenta como una invitación: de una en una, para no pasarse del máximo diario.
  const joined = mate ? await inTurn(`invitar:${actor}`, join) : await join();
  await stopWaitingThatDay(deps, actor, joined);
  return joined;
}

export const moveSeat = (deps: Deps, actor: string, id: string, seat: Seat) =>
  asPlayer(deps, id, actor, (m, ctx) => cmd.moveSeat(m, actor, seat, ctx));
export const arrangeSeats = (deps: Deps, actor: string, id: string, next: Positions, seen: Positions | null = null): Promise<Match> =>
  asPlayer(deps, id, actor, (m, ctx) => arrange(m, actor, next, ctx, seen));
export const leaveMatch = (deps: Deps, actor: string, id: string) =>
  asPlayer(deps, id, actor, (m, ctx) => cmd.leave(m, actor, ctx));
export const takeCharge = (deps: Deps, actor: string, id: string) =>
  asPlayer(deps, id, actor, (m, ctx) => cmd.takeCharge(m, actor, ctx));
export const setCourt = (deps: Deps, actor: string, id: string, number: number, holder: string) =>
  asPlayer(deps, id, actor, (m, ctx) => cmd.setCourt(m, actor, number, holder, ctx));
export const noCourt = (deps: Deps, actor: string, id: string) =>
  asPlayer(deps, id, actor, (m, ctx) => cmd.noCourt(m, actor, ctx));
export const clearCourt = (deps: Deps, actor: string, id: string) =>
  asPlayer(deps, id, actor, (m, ctx) => cmd.clearCourt(m, actor, ctx));
export const cancelMatch = (deps: Deps, actor: string, id: string) =>
  asPlayer(deps, id, actor, (m, ctx) => cmd.cancel(m, actor, null, false, ctx));

export const changeTime = (deps: Deps, actor: string, id: string, time: Clock) =>
  asPlayer(deps, id, actor, async (m, ctx) => {
    const out = cmd.changeTime(m, actor, time, ctx);
    await assertHour(deps, m.day, time);
    return out;
  });

export async function openToAll(deps: Deps, actor: string, id: string, range: RangeKind, kind: cmd.SameKind) {
  const me = await playable(deps, actor);
  if (!kindFits(kind, me.gender)) throw new RuleError('No puedes abrir un partido de ese tipo.');
  return asPlayer(deps, id, actor, (m, ctx) => cmd.openToAll(m, actor, rangeAround(me.elo, range), kind, ctx));
}

/** `range` o `kind` en null: se quedan como están. */
export type ConditionsInput = Readonly<{ range: RangeKind | null; kind: MatchKind | null; friendly: boolean }>;

export async function editConditions(deps: Deps, actor: string, id: string, { range, kind, friendly }: ConditionsInput): Promise<Match> {
  const me = await playable(deps, actor);
  return asPlayer(deps, id, actor, async (m) => {
    if (kind && kind !== m.kind && !kindFits(kind, me.gender)) throw new RuleError('No puedes organizar un partido de ese tipo.');
    const next = { range: range ? rangeAround(me.elo, range) : m.range, kind: kind ?? m.kind, friendly };
    return conditions.editConditions(m, actor, next, await contextFor(deps, m, [actor, ...m.waiting.map((w) => w.memberId)]));
  });
}

export const proposeResult = (deps: Deps, actor: string, id: string, teams: Teams, sets: ReadonlyArray<SetScore>) =>
  asPlayer(deps, id, actor, (m, ctx) => cmd.propose(m, actor, teams, sets, ctx));
export const counterResult = (deps: Deps, actor: string, id: string, teams: Teams, sets: ReadonlyArray<SetScore>) =>
  asPlayer(deps, id, actor, (m, ctx) => cmd.counterPropose(m, actor, teams, sets, ctx));

export type Answer = 'confirmar' | 'aceptar' | 'rechazar';
const ANSWERS = { confirmar: cmd.confirm, aceptar: cmd.acceptCounter, rechazar: cmd.rejectCounter } as const;
export const answerResult = (deps: Deps, actor: string, id: string, answer: Answer) =>
  asPlayer(deps, id, actor, (m, ctx) => ANSWERS[answer](m, actor, ctx));

// Quien llama comprueba antes que `admin` administra.
export const adminCancel = (deps: Deps, admin: string, id: string, reason: string) =>
  command(deps, id, admin, (m, ctx) => cmd.cancel(m, admin, reason, true, ctx));
export const adminRemove = (deps: Deps, admin: string, id: string, target: string, reason: string) =>
  command(deps, id, admin, (m, ctx) => cmd.adminRemove(m, target, reason, ctx));
export const adminDecide = (deps: Deps, admin: string, id: string, verdict: cmd.Verdict) =>
  command(deps, id, admin, (m, ctx) => cmd.decide(m, admin, verdict, ctx));

/** Saca a una persona de sus partidos por jugar y, si se va del todo, deja sin resultado los que estén a medias. */
export async function leaveAll(deps: Deps, memberId: string, forGood: boolean): Promise<void> {
  await leaveCompetitions(deps, memberId, forGood ? 'borrado' : 'suspendido');
  for (const m of await deps.store.social.hopefulFor(memberId)) {
    await command(deps, m.id, memberId, (now, ctx) => cmd.withdraw(now, memberId, ctx));
  }
  const mine = await deps.store.listForMember(memberId);
  for (const m of mine.filter((x) => !['cerrado', 'sin_resultado', 'cancelado'].includes(x.status))) {
    await command(deps, m.id, memberId, (now, ctx) => {
      if (now.status === 'programado') return cmd.leave(now, memberId, ctx);
      const pending = !['cerrado', 'sin_resultado', 'cancelado'].includes(now.status);
      return forGood && pending ? cmd.abandon(now) : { match: now, notices: [], levels: [] };
    });
  }
}
