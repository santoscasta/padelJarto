/** Modelo del partido y consultas que no lo cambian. */
import type { LevelRange, Tenths } from './level';
import { formatTenths, isAnyLevel } from './level';
import type { PushDraft } from './notice-push';
import type { LevelChange } from './rating';
import type { SetScore } from './score';
import { bookingOpensAt, HOUR, DAY_MS, MINUTE, startOf, type Clock, type Day } from './time';

export type Seat = 1 | 2 | 3 | 4;
export const SEATS: ReadonlyArray<Seat> = [1, 2, 3, 4];
export const COURTS = [1, 2, 3, 4] as const;

export type Gender = 'mujer' | 'hombre' | 'nd';
export type MatchKind = 'todos' | 'femenino' | 'masculino' | 'mixto';
export type Visibility = 'abierto' | 'privado';
export type CourtState = 'sin_reservar' | 'reservada' | 'no_conseguida';
export type MatchStatus =
  | 'programado' | 'por_resultado' | 'propuesto' | 'discutido'
  | 'en_revision' | 'cerrado' | 'sin_resultado' | 'cancelado';

export type Slot = Readonly<{ memberId: string; seat: Seat; joinedAt: number }>;
export type Teams = Readonly<{ a: readonly [string, string]; b: readonly [string, string] }>;
export type Proposal = Readonly<{ by: string; at: number; teams: Teams; sets: ReadonlyArray<SetScore> }>;
export type Court = Readonly<{ state: CourtState; number: number | null; holderId: string | null }>;

/**
 * `until`: hasta cuándo se le guarda la plaza, si es su turno. `gender`: solo en los mixtos, donde decide qué plazas le valen.
 * `by`: quién le guarda la plaza de al lado. `muted`: no quiere invitaciones de esa persona; la plaza se guarda igual, para que no
 * se note, pero no se entera.
 */
export type Waiter = Readonly<{ memberId: string; since: number; until: number | null; gender?: Gender; by?: string; muted?: boolean }>;
/** `muted`: la otra persona no quiere invitaciones de quien la hizo. No la ve, y a quien invita no se le dice. */
export type Invite = Readonly<{ memberId: string; by: string; at: number; answer: 'si' | 'no' | null; muted: boolean }>;
/** Partido de un cruce de torneo o liga: solo entran esos cuatro y las parejas no cambian. */
export type FixtureRef = Readonly<{ competitionId: string; fixtureId: string; title: string; decisive: boolean; teams: Teams }>;

export type MatchExtra = Readonly<{
  waiting: ReadonlyArray<Waiter>;
  /** Turnos perdidos, para decírselo a quien llega tarde. */
  missed: ReadonlyArray<Readonly<{ memberId: string; until: number }>>;
  invites: ReadonlyArray<Invite>;
  /** A quién ha quitado un administrador: no puede apuntarse a la espera. */
  barred: ReadonlyArray<string>;
  /** Quien ha estado o ya fue avisado: no se le vuelve a proponer. */
  known: ReadonlyArray<string>;
  /** Cuándo proponerlo a quien le venga bien («Avísame»). */
  announceAt: number | null;
  repeatOf: string | null;
  fixture: FixtureRef | null;
  /** Amistoso: su resultado no mueve el nivel. */
  friendly: boolean;
  /** Quién lo propuso desde «Quiero jugar», guardando plazas: una vez por persona y día. */
  proposedBy: string | null;
  /** Parejas que había antes de cada cambio de posiciones: de ellas depende quién puede confirmar el resultado. */
  formerPairs: ReadonlyArray<readonly [string, string]>;
  /** Cuántas plazas se han cubierto desde la lista de espera. Falta en los partidos de antes de contarlo: no es un cero. */
  covered?: number;
}>;
export const NO_EXTRA: MatchExtra = {
  waiting: [], missed: [], invites: [], barred: [], known: [], announceAt: null, repeatOf: null, fixture: null, friendly: false, proposedBy: null,
  formerPairs: [],
};

export type Match = MatchExtra & Readonly<{
  id: string;
  code: string;
  day: Day;
  time: Clock;
  visibility: Visibility;
  range: LevelRange;
  kind: MatchKind;
  organizerId: string;
  bookerId: string;
  players: ReadonlyArray<Slot>;
  court: Court;
  status: MatchStatus;
  proposal: Proposal | null;
  counter: Proposal | null;
  final: Proposal | null;
  reviewAt: number | null;
  reason: string | null;
  createdAt: number;
  /** Hasta cuándo se han tratado los plazos. */
  tickedAt: number;
  version: number;
}>;

export type NoticeDraft = Readonly<{ to: string; kind: string; text: string; mail: boolean; href: string; push?: PushDraft | null }>;
export type Outcome = Readonly<{
  match: Match;
  notices: ReadonlyArray<NoticeDraft>;
  levels: ReadonlyArray<LevelChange>;
}>;

export const RESPONSE_MS = 48 * HOUR;
export const RESULT_WINDOW_MS = 7 * DAY_MS;
export const REVIEW_MS = 14 * DAY_MS;
export const RESULT_FROM_MS = 60 * MINUTE;

export const isPlayer = (m: Match, id: string): boolean => m.players.some((p) => p.memberId === id);
export const isFull = (m: Match): boolean => m.players.length === 4;
export const slotAt = (m: Match, seat: Seat): Slot | null => m.players.find((p) => p.seat === seat) ?? null;
export const freeSeats = (m: Match): ReadonlyArray<Seat> => SEATS.filter((s) => !slotAt(m, s));
export const partnerSeat = (seat: Seat): Seat => ([2, 1, 4, 3] as const)[seat - 1];
export const inTeam = (team: readonly [string, string], id: string): boolean => team.includes(id);

/** Quiénes deben contestar a una propuesta: la pareja contraria a quien la hizo. */
export function rivalsOf(p: Proposal): readonly [string, string] {
  return inTeam(p.teams.a, p.by) ? p.teams.b : p.teams.a;
}
export function sideOf(p: Proposal): readonly [string, string] {
  return inTeam(p.teams.a, p.by) ? p.teams.a : p.teams.b;
}

/** Quién puede contestar ahora mismo, y hasta cuándo. */
export function awaiting(m: Match): Readonly<{ ids: readonly [string, string]; until: number }> | null {
  if (m.status === 'propuesto' && m.proposal) {
    return { ids: rivalsOf(m.proposal), until: m.proposal.at + RESPONSE_MS };
  }
  if (m.status === 'discutido' && m.proposal && m.counter) {
    return { ids: sideOf(m.proposal), until: m.counter.at + RESPONSE_MS };
  }
  return null;
}

/**
 * Quien propone elige las parejas, así que solo cierra el resultado un rival de verdad: según esas parejas
 * y según las plazas, las de ahora y las de antes de cada cambio. Si no, dos compañeros podrían ponerse de acuerdo contra los otros dos.
 */
export function canSeal(m: Match, id: string): boolean {
  const version = m.status === 'discutido' ? m.counter : m.proposal;
  if (!version || !awaiting(m)?.ids.includes(id)) return false;
  const pairs = [version.teams.a, version.teams.b, ...pairsOf(m), ...m.formerPairs];
  return !pairs.some((pair) => inTeam(pair, version.by) && inTeam(pair, id));
}

/** A quién le toca responder de verdad. Si nadie puede aceptar, a los dos: solo queda no estar de acuerdo. */
export function responders(m: Match): ReadonlyArray<string> {
  const ids = awaiting(m)?.ids ?? [];
  const sealers = ids.filter((id) => canSeal(m, id));
  return sealers.length > 0 ? sealers : ids;
}

export const canBookCourt = (m: Match, now: number): boolean =>
  m.status === 'programado' && now >= bookingOpensAt(m.day) && now < startOf(m);

export const resultOpensAt = (m: Match): number => startOf(m) + RESULT_FROM_MS;
export const resultClosesAt = (m: Match): number => startOf(m) + RESULT_WINDOW_MS;

/** Las parejas ya formadas, aunque falte gente. */
export const pairsOf = (m: Match): ReadonlyArray<readonly [string, string]> =>
  ([[1, 2], [3, 4]] as const).flatMap(([x, y]) => {
    const [one, other] = [slotAt(m, x), slotAt(m, y)];
    return one && other ? [[one.memberId, other.memberId] as const] : [];
  });

export function teamsFromSeats(m: Match): Teams | null {
  const ids = SEATS.map((s) => slotAt(m, s)?.memberId);
  if (ids.some((id) => !id)) return null;
  const [p1, p2, p3, p4] = ids as [string, string, string, string];
  return { a: [p1, p2], b: [p3, p4] };
}

export const kindText: Record<MatchKind, string> = {
  todos: 'Todos', femenino: 'Femenino', masculino: 'Masculino', mixto: 'Mixto',
};

export function rangeText(r: LevelRange): string {
  return isAnyLevel(r) ? 'Cualquier nivel' : `Nivel ${formatTenths(r.min)}–${formatTenths(r.max)}`;
}

export const kindFits = (kind: MatchKind, gender: Gender): boolean =>
  kind === 'todos' || (kind === 'mixto' ? gender !== 'nd' : gender === (kind === 'femenino' ? 'mujer' : 'hombre'));

/** En un mixto cada pareja es de una mujer y un hombre: la plaza dice de quién es. */
export const seatGender = (seat: Seat): Gender => (seat % 2 === 1 ? 'mujer' : 'hombre');
export const seatFits = (kind: MatchKind, seat: Seat, gender: Gender): boolean =>
  kind !== 'mixto' || seatGender(seat) === gender;

/** En un mixto, una pareja completa se coloca como quiera; quien espera pareja, en la plaza de su género. */
export function pairsFit(kind: MatchKind, seats: ReadonlyArray<Gender | null>): boolean {
  return kind !== 'mixto' || SEATS.every((s) => {
    const [own, mate] = [seats[s - 1], seats[partnerSeat(s) - 1]];
    return own === null || (mate === null ? seatGender(s) === own : own !== 'nd' && mate !== 'nd' && own !== mate);
  });
}
/** Quien se queda sin pareja en un mixto pasa a la plaza de su género, para que la libre sea de quien falta. */
export function loneSeats(m: Match, genderOf: (id: string) => Gender): Match {
  if (m.kind !== 'mixto') return m;
  const isLost = (p: Slot) => !slotAt(m, partnerSeat(p.seat)) && genderOf(p.memberId) !== 'nd' && !seatFits(m.kind, p.seat, genderOf(p.memberId));
  return { ...m, players: m.players.map((p) => (isLost(p) ? { ...p, seat: partnerSeat(p.seat) } : p)) };
}

export type Joiner = Readonly<{ id: string; elo: number | null; level: Tenths | null; gender: Gender }>;

export const TEXT_NO_LEVEL = 'Antes de jugar, contesta cinco preguntas para saber tu nivel.';
export const TEXT_DAY_TAKEN = 'Ya tienes un partido ese día. El club permite un turno por persona y día.';
export const TEXT_FULL = 'El partido se acaba de completar.';

export type StatusTag = Readonly<{ text: string; tone: 'oro' | 'cesped' | 'cielo' | 'casco' | 'brote' | 'niebla' }>;
