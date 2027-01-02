/** Traducción entre las filas de la base de datos y el dominio. */
import { nextAt } from '@/lib/domain/advance';
import { NO_EXTRA, type Match, type MatchExtra, type NoticeDraft, type Proposal, type Seat } from '@/lib/domain/match';
import { topicOf, type Topic } from '@/lib/domain/notice-topic';
import { pushAt } from '@/lib/domain/notice-push';
import type { AdminLogEntry, Commit, LevelEntry, MatchLevel, Member, MemberPatch, Notice } from './types';

type Row = Record<string, unknown>;
const ms = (v: unknown): number => Date.parse(String(v));
const msOrNull = (v: unknown): number | null => (v ? ms(v) : null);
const iso = (v: number | null): string | null => (v === null ? null : new Date(v).toISOString());
const text = (v: unknown): string | null => (v === null || v === undefined ? null : String(v));

export function memberFrom(r: Row): Member {
  return {
    id: String(r.id),
    status: r.status as Member['status'],
    role: r.role as Member['role'],
    firstName: text(r.first_name),
    lastName: text(r.last_name),
    memberNumber: text(r.member_number),
    gender: r.gender as Member['gender'],
    email: text(r.email),
    elo: r.elo === null ? null : Number(r.elo),
    rated: Number(r.rated),
    played: Number(r.played),
    won: Number(r.won),
    mail: Boolean(r.mail),
    photo: text(r.photo),
    reason: text(r.reason),
    requestedAt: ms(r.requested_at),
    decidedAt: msOrNull(r.decided_at),
    ...((r.quiet as Topic[] | undefined)?.length ? { quiet: r.quiet as Topic[] } : {}),
    ...(r.privacy_at ? { privacyAt: ms(r.privacy_at) } : {}),
  };
}

const MOMENTS: ReadonlyArray<string> = ['requestedAt', 'decidedAt', 'privacyAt'];
const COLUMNS: Record<keyof MemberPatch, string> = {
  status: 'status', role: 'role', firstName: 'first_name', lastName: 'last_name', memberNumber: 'member_number', gender: 'gender',
  email: 'email', mail: 'mail', photo: 'photo', reason: 'reason', requestedAt: 'requested_at', decidedAt: 'decided_at',
  privacyAt: 'privacy_at', quiet: 'quiet',
};

export function memberPatchRow(patch: MemberPatch): Row {
  return Object.fromEntries(
    Object.entries(patch)
      .filter(([, value]) => value !== undefined)
      .map(([key, value]) => [
        COLUMNS[key as keyof MemberPatch],
        MOMENTS.includes(key) ? iso(value as number | null) : value,
      ]),
  );
}

export function memberRow(m: Member): Row {
  const { id, elo, rated, played, won, ...rest } = m;
  return { id, elo, rated, played, won, ...memberPatchRow(rest) };
}

export function matchFrom(r: Row): Match {
  const players = (r.club_match_players ?? []) as ReadonlyArray<Row>;
  return {
    ...NO_EXTRA, ...(r.extra as Partial<MatchExtra> | null), repeatOf: text(r.repeat_of),
    id: String(r.id),
    code: String(r.code),
    day: String(r.day).slice(0, 10),
    time: String(r.time),
    visibility: r.visibility as Match['visibility'],
    range: { min: Number(r.range_min), max: Number(r.range_max) },
    kind: r.kind as Match['kind'],
    organizerId: String(r.organizer_id),
    bookerId: String(r.booker_id),
    players: players
      .map((p) => ({ memberId: String(p.member_id), seat: Number(p.seat) as Seat, joinedAt: ms(p.joined_at) }))
      .sort((a, b) => a.seat - b.seat),
    court: {
      state: r.court_state as Match['court']['state'],
      number: r.court_number === null ? null : Number(r.court_number),
      holderId: text(r.court_holder_id),
    },
    status: r.status as Match['status'],
    proposal: (r.proposal ?? null) as Proposal | null,
    counter: (r.counter ?? null) as Proposal | null,
    final: (r.final ?? null) as Proposal | null,
    reviewAt: msOrNull(r.review_at),
    reason: text(r.reason),
    createdAt: ms(r.created_at),
    tickedAt: ms(r.ticked_at),
    version: Number(r.version),
  };
}

export const noticeRow = (n: NoticeDraft, now: number): Row => ({
  to: n.to, kind: n.kind, text: n.text, href: n.href, mail: n.mail, topic: topicOf(n.kind),
  push_text: n.push?.text ?? null, push_at: n.push ? iso(pushAt(n.push, now)) : null,
});

const extraRow = ({ waiting, missed, invites, barred, known, announceAt, fixture, friendly, proposedBy, formerPairs, covered }: MatchExtra): Row =>
  ({ waiting, missed, invites, barred, known, announceAt, fixture, friendly, proposedBy, formerPairs, covered });

export function commitPayload({ match: m, expected, notices, levels }: Commit, now: number): Row {
  return {
    expected,
    match: {
      id: m.id, code: m.code, day: m.day, time: m.time, visibility: m.visibility,
      range_min: m.range.min, range_max: m.range.max, kind: m.kind,
      organizer_id: m.organizerId, booker_id: m.bookerId,
      court_state: m.court.state, court_number: m.court.number, court_holder_id: m.court.holderId,
      status: m.status, proposal: m.proposal, counter: m.counter, final: m.final,
      review_at: iso(m.reviewAt), reason: m.reason,
      created_at: iso(m.createdAt), ticked_at: iso(m.tickedAt), next_at: iso(nextAt(m)), version: m.version,
      repeat_of: m.repeatOf, extra: extraRow(m),
    },
    players: m.players.map((p) => ({ member_id: p.memberId, seat: p.seat, joined_at: iso(p.joinedAt) })),
    levels: levels.map((l) => ({ member_id: l.memberId, before: l.before, after: l.after, outcome: l.outcome })),
    notices: notices.map((n) => noticeRow(n, now)),
  };
}

export const noticeFrom = (r: Row): Notice => ({
  id: String(r.id), kind: String(r.kind), text: String(r.text), href: String(r.href),
  readAt: msOrNull(r.read_at), createdAt: ms(r.created_at),
});

export const adminLogFrom = (r: Row): AdminLogEntry => ({
  adminId: String(r.admin_id), action: r.action as AdminLogEntry['action'], memberId: text(r.member_id), detail: text(r.detail),
  createdAt: ms(r.created_at),
});

/** Un cambio de nivel, venga de un partido o de un administrador. */
export const entryFrom = (r: Row): LevelEntry => ({
  matchId: text(r.match_id), memberId: String(r.member_id), before: Number(r.before), after: Number(r.after),
  outcome: r.outcome, createdAt: ms(r.created_at), ...(r.outcome === 'ajuste' && { reason: text(r.reason) }),
} as LevelEntry);
export const levelFrom = (r: Row): MatchLevel => entryFrom(r) as MatchLevel;
