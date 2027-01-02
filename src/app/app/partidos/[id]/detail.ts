import { rangeKindOf, type RangeKind } from '@/lib/domain/level';
import type { Gender, Match, MatchKind, MatchStatus, Seat, StatusTag } from '@/lib/domain/match';
import { canReportAbsence, type Absence } from '@/lib/domain/absences';
import { inviteFor } from '@/lib/domain/access';
import { canHold, heldUntil, isKept, seatsFor, waiterOf } from '@/lib/domain/waitlist';
import { awaiting, canBookCourt, isFull, isPlayer, SEATS } from '@/lib/domain/match';
import { canArrange } from '@/lib/domain/positions';
import { isInFixture } from '@/lib/domain/fixture-match';
import { hasLead } from '@/lib/domain/commands';
import { dayShort, startOf } from '@/lib/domain/time';
import { appUrl } from '@/lib/env';
import { shortName } from '@/lib/service/deps';
import { canSee } from '@/lib/service/matches';
import { canRepeat, fitsMatch } from '@/lib/service/seats';
import { joinNames, leavesText, levelHint, playedHint } from '@/lib/view/text';
import type { Check } from '@/components/ui/Checks';
import type { Member } from '@/lib/store/types';
import { bookingSteps } from '@/lib/view/booking-guide';
import { matchView, type MatchView, type People } from '@/lib/view/match-view';
import type { ChatView } from '@/lib/view/chat';
import { matchLine } from '@/lib/view/deadline';
import { courtDuty, type CourtDuty } from '@/lib/view/situation';
import { nextStepFor, shareHint, shareText, shareUrl, type NextStep } from '@/lib/view/next-step';

/** Todo lo que necesita la ficha, ya filtrado para quien la mira. */
export type MatchDetail = Readonly<{
  view: MatchView;
  tag: StatusTag;
  status: MatchStatus;
  dayText: string;
  /** «Partido del martes 5 de enero · 19:30», para decir de cuál se habla antes de confirmar algo. */
  about: string;
  full: boolean;
  step: NextStep;
  code: string | null;
  isPlayer: boolean;
  justJoined: boolean;
  isOrganizer: boolean;
  isBooker: boolean;
  isAdmin: boolean;
  /** Programado y sin empezar: todavía se puede cambiar. */
  editable: boolean;
  canBook: boolean;
  /** Puede recolocar a quienes juegan. */
  canArrange: boolean;
  /** En un mixto, quién es mujer u hombre, para colocar las parejas. */
  genders: Readonly<Record<string, Gender>>;
  bookingSteps: ReadonlyArray<string>;
  /** A quién le toca la pista mientras falte. */
  duty: CourtDuty | null;
  organizer: string;
  court: Readonly<{ state: Match['court']['state']; number: number | null; holder: string | null; holderId: string | null; holderIsMe: boolean }>;
  otherCourts: ReadonlyArray<number>;
  hours: ReadonlyArray<string>;
  share: Readonly<{ text: string; url: string; hint: string | null }> | null;
  /** Condición que no cumple y se salta porque trae el enlace de un jugador. */
  pass: string | null;
  elo: number | null;
  /** Nombre del torneo o la liga, si es un cruce. */
  fixture: string | null;
  /** Le proponen fecha para su cruce y aún no ha contestado. */
  mustAnswer: boolean;
  /** Milisegundos hasta que venza el plazo que se enseña. */
  expiresIn: number | null;
  /** De dónde se viene, para que las pantallas de dentro lo conserven. */
  from: string | null;
  /** «2 personas en lista de espera», para quien juega. */
  waiting: string | null;
  /** A quién ha invitado quien mira, y quién ha dicho que no. */
  invited: string | null;
  /** Partido de ese día cuya lista de espera dejaría al unirse. */
  leavesList: string | null;
  inviter: Readonly<{ id: string; name: string; muted: boolean }> | null;
  /** Compañeros, guardados o no, a los que se puede invitar ahora. */
  invitable: ReadonlyArray<Check>;
  canInvite: boolean;
  /** Con quién puede unirse en pareja, guardándole plaza. Vacío si no da tiempo o no hay sitio para dos. */
  mates: ReadonlyArray<Check>;
  /** Plazas guardadas para la pareja de quien está al lado. */
  kept: ReadonlyArray<Seat>;
  repeat: Readonly<{ href: string; done: boolean }> | null;
  /** Los otros tres, para guardarlos. */
  savable: ReadonlyArray<Check>;
  absences: Readonly<{ options: ReadonlyArray<Check>; reported: ReadonlyArray<string> }> | null;
  gender: Gender;
  /** Lo que puede cambiar quien organiza. `range` es null si su nivel se ha movido y ya no coincide con ninguna opción. */
  conditions: Readonly<{ open: boolean; range: RangeKind | null; kind: MatchKind; friendly: boolean }> | null;
  /** Mensajes entre los jugadores: solo para quien juega. */
  chat: ChatView | null;
}>;

type Input = Readonly<{
  match: Match; people: People; me: Member; isAdmin: boolean; now: number; block: string | null; code: string | null;
  hours: ReadonlyArray<string>; taken: Readonly<Record<string, ReadonlyArray<number>>>;
  waitBlock: string | null;
  pass: string | null;
  companions: ReadonlyArray<Member>;
  /** Con quién ha jugado y no tiene guardado. */
  partners: ReadonlyArray<Member>;
  hopeful: ReadonlyArray<Match>;
  reported: ReadonlyArray<Absence>;
  repeated: Match | null;
  mutes: ReadonlyArray<string>;
  from: string | null;
  chat: ChatView | null;
}>;

const option = (p: Member): Check => ({ value: p.id, label: shortName(p), hint: levelHint(p) });

const playedOption = (p: Member): Check => ({ ...option(p), hint: playedHint(p) });

function waitingText(m: Match): string | null {
  if (m.waiting.length === 0 || heldUntil(m) !== null) return null;
  return m.waiting.length === 1 ? '1 persona en lista de espera' : `${m.waiting.length} personas en lista de espera`;
}

/** De quien no contesta no se dice nada, para no delatar a quien ha silenciado. */
function invitedText(m: Match, me: string, people: People): string | null {
  const mine = m.invites.filter((i) => i.by === me && !isPlayer(m, i.memberId));
  if (m.status !== 'programado' || isFull(m) || mine.length === 0) return null;
  const names = (list: Match['invites']) => joinNames(list.map((i) => shortName(people.get(i.memberId))));
  const no = mine.filter((i) => i.answer === 'no');
  return `Has invitado a ${names(mine)}${no.length > 0 ? ` ${names(no)} no ${no.length === 1 ? 'puede' : 'pueden'}.` : ''}`;
}

/** Compañeros, repetir y ausencias: solo para quien juega el partido. */
function socialOf({ match: m, people, me, isAdmin, now, companions, partners, hopeful, reported, repeated, mutes }: Input) {
  const inside = isPlayer(m, me.id);
  const others = inside ? m.players.filter((p) => p.memberId !== me.id).flatMap((p) => people.get(p.memberId) ?? []) : [];
  const alive = others.filter((p) => p.status === 'aprobado');
  const saved = companions.map((p) => p.id);
  const sameDay = hopeful.filter((x) => x.day === m.day && x.id !== m.id && waiterOf(x, me.id));
  const invite = inviteFor(m, me.id);
  const free = inside && !isFull(m) && !m.fixture && heldUntil(m) === null && m.status === 'programado' && now < startOf(m);
  // Una plaza para quien mira y otra sin guardar para su pareja.
  const pairFits = !inside && !m.fixture && canHold(m, now) && seatsFor(m, null) - (waiterOf(m, me.id)?.until ? 0 : 1) > 0;
  const taken = [...m.players.map((p) => p.memberId), ...m.invites.filter((i) => !i.muted || i.by === me.id).map((i) => i.memberId)];
  const canCome = (p: Member) => !taken.includes(p.id) && fitsMatch(m, p);
  return {
    fixture: m.fixture?.title ?? null,
    waiting: inside ? waitingText(m) : null,
    leavesList: leavesText(sameDay.map((x) => x.time)),
    invited: inside ? invitedText(m, me.id, people) : null,
    inviter: invite && !inside ? { id: invite.by, name: shortName(people.get(invite.by)), muted: mutes.includes(invite.by) } : null,
    canInvite: free,
    invitable: free ? [...companions.filter(canCome).map(option), ...partners.filter(canCome).map(playedOption)] : [],
    mates: pairFits ? [...companions.filter(canCome).map(option), ...partners.filter(canCome).map(playedOption)] : [],
    kept: SEATS.filter((s) => isKept(m, s, me.id)),
    repeat: canRepeat(m, me.id) && (!repeated || canSee(repeated, { id: me.id, seesAll: isAdmin })) ? { href: repeated ? `/app/partidos/${repeated.id}` : `/app/partidos/nuevo?repetir=${m.id}`, done: repeated !== null } : null,
    savable: m.status === 'cerrado' ? alive.filter((p) => !saved.includes(p.id)).map(option) : [],
    absences: m.players.length === 4 && canReportAbsence(m, me.id, now)
      ? { options: others.map((p) => ({ value: p.id, label: shortName(p) })), reported: reported.filter((a) => a.matchId === m.id).map((a) => a.memberId) }
      : null,
  };
}

const JUST_NOW_MS = 10_000;

export function detailOf(input: Input): MatchDetail {
  const { match: m, people, me, isAdmin, now, block, waitBlock, code, hours, taken } = input;
  const social = socialOf(input);
  const inside = isPlayer(m, me.id);
  const mySlot = m.players.find((p) => p.memberId === me.id);
  const view = matchView(m, people, me.id, inside);
  const short = matchView(m, people, me.id);
  const nameOf = (id: string | null) => short.seats.find((s) => s?.memberId === id)?.name ?? '';
  const editable = m.status === 'programado' && now < startOf(m);
  const url = shareUrl(m, appUrl(), inside);
  const canShare = editable && !m.fixture && heldUntil(m) === null && (inside || m.visibility === 'abierto');
  const until = waiterOf(m, me.id)?.until ?? (inside ? awaiting(m)?.until : undefined);
  return {
    ...social, chat: input.chat, from: input.from, expiresIn: until ? until - now : null,
    mustAnswer: isInFixture(m, me.id) && !inside && editable,
    view, tag: view.tag, status: m.status, dayText: dayShort(m.day), about: matchLine(m), full: isFull(m), step: nextStepFor(m, me.id, now, { join: block, wait: waitBlock, inviter: social.inviter?.name }),
    code, isPlayer: inside, justJoined: now - (mySlot?.joinedAt ?? 0) < JUST_NOW_MS, isOrganizer: m.organizerId === me.id, isBooker: m.bookerId === me.id, isAdmin, editable,
    canArrange: inside && canArrange(m),
    genders: inside && m.kind === 'mixto' ? Object.fromEntries(m.players.map((p) => [p.memberId, people.get(p.memberId)?.gender ?? 'nd'])) : {},
    canBook: canBookCourt(m, now), bookingSteps: bookingSteps(m), duty: courtDuty(m, me.id, nameOf(m.bookerId), now),
    organizer: nameOf(m.organizerId),
    court: {
      state: m.court.state, number: m.court.number, holder: m.court.holderId && inside ? nameOf(m.court.holderId) : null,
      holderId: inside ? m.court.holderId : null, holderIsMe: m.court.holderId === me.id,
    },
    otherCourts: (taken[m.time] ?? []).filter((n) => n !== m.court.number),
    hours: hours.filter((h) => h !== m.time && hasLead(m.day, h, now) && (taken[h] ?? []).length < 4),
    share: canShare ? { text: shareText(m, url, inside), url, hint: shareHint(m, inside) } : null, pass: input.pass, elo: me.elo, gender: me.gender,
    conditions: editable && !m.fixture && m.organizerId === me.id && inside && me.elo !== null
      ? { open: m.visibility === 'abierto', range: rangeKindOf(me.elo, m.range), kind: m.kind, friendly: m.friendly } : null,
  };
}
