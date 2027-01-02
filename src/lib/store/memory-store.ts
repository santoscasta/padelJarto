/** Almacén en memoria con las mismas reglas que la base de datos. Para pruebas y para el modo demo local. */
import { randomUUID } from 'node:crypto';
import { nextAt } from '@/lib/domain/advance';
import { topicOf } from '@/lib/domain/notice-topic';
import { pushAt } from '@/lib/domain/notice-push';
import { MAX_DEVICES, type Device } from '@/lib/domain/device';
import { PROVISIONAL_MATCHES } from '@/lib/domain/level';
import type { CourtState, Gender, Match, MatchKind } from '@/lib/domain/match';
import type { MemberRole } from '@/lib/domain/roles';
import { addDays, DAY_MS, dayOf, HOUR, instant, MINUTE } from '@/lib/domain/time';
import {
  DEFAULT_HOURS, RETRY_MS,
  type AdminLogDraft, type AdminLogEntry, type ClubStats, type Commit, type CommitResult, type LevelAdjustment, type LevelEntry, type Member, type MemberStatus, type Notice, type MailState, type OutgoingMail,
  type OutgoingPush, type Store, type VapidKeys,
} from './types';
import { MemoryChat } from './memory-chat';
import { MemoryCompetitions } from './memory-competitions';
import { MemoryFarewells } from './memory-farewells';
import { MemorySocial } from './memory-social';
import { matchesWords, searchWords } from './search';

type StoredNotice = Notice & Readonly<{ memberId: string; mailState: string; mailAt: number; pushText: string | null; pushState: string; pushAt: number | null }>;

/** Cuánto se espera a saber cómo acabó un envío antes de darlo por perdido y repetirlo. */
const MAIL_LEASE_MS = 15 * MINUTE;
const PUSH_LEASE_MS = 10 * MINUTE;
const QUEUED: ReadonlyArray<string> = ['pendiente', 'enviando'];
/** Avisos que dejan de ser ciertos cuando el partido se llena, empieza o se cancela. */
const OFFERS: ReadonlyArray<string> = ['avisame', 'invitacion', 'turno', 'plaza_libre'];
const played = (m: Match): boolean => m.status !== 'programado' && m.status !== 'cancelado';
const active = (m: Match): boolean => m.status !== 'cancelado';
const plays = (m: Match, id: string): boolean => m.players.some((p) => p.memberId === id);
const byStart = (a: Match, b: Match): number => `${a.day}${a.time}`.localeCompare(`${b.day}${b.time}`);

export class MemoryStore implements Store {
  readonly social: MemorySocial = new MemorySocial({
    matches: () => [...this.matches.values()],
    members: () => [...this.members.values()],
    heard: (id, since) => this.notices.filter((n) => n.memberId === id && n.kind === 'avisame' && n.pushText && n.createdAt >= since).length,
  });
  readonly competitions: MemoryCompetitions = new MemoryCompetitions({
    matches: () => [...this.matches.values()], notify: (draft) => this.addNotice(draft, false),
  });
  readonly chat: MemoryChat = new MemoryChat({
    dayOf: (id) => this.matches.get(id)?.day,
    notices: () => this.notices,
    keep: (test) => { this.notices = this.notices.filter(test); },
    markRead: (memberId, id) => this.markRead(memberId, id),
  });
  readonly farewells: MemoryFarewells = new MemoryFarewells(() => this.clock());
  private members = new Map<string, Member>();
  private matches = new Map<string, Match>();
  private levels: ReadonlyArray<LevelEntry> = [];
  private notices: ReadonlyArray<StoredNotice> = [];
  private log: ReadonlyArray<AdminLogEntry> = [];
  private photos = new Map<string, Uint8Array>();
  private devices: ReadonlyArray<Device & Readonly<{ memberId: string }>> = [];
  private vapid: VapidKeys | null = null;
  private lastRun: number | null = null;
  private hours: ReadonlyArray<string> = DEFAULT_HOURS;

  constructor(private readonly clock: () => number = Date.now) {}

  async getMember(id: string) { return this.members.get(id) ?? null; }
  async getMembers(ids: ReadonlyArray<string>) {
    return [...new Set(ids)].flatMap((id) => this.members.get(id) ?? []);
  }
  async membersByEmail(emails: ReadonlyArray<string>) {
    return [...this.members.values()].filter((m) => m.email && emails.includes(m.email.toLowerCase()));
  }
  async membersByStatus(status: MemberStatus) {
    return [...this.members.values()].filter((m) => m.status === status).sort((a, b) => a.requestedAt - b.requestedAt);
  }
  async membersWithRole() {
    return [...this.members.values()].filter((m) => m.role !== 'socio' && m.status === 'aprobado')
      .sort((a, b) => `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`, 'es'));
  }
  async searchMembers(text: string) {
    const words = searchWords(text);
    return [...this.members.values()]
      .filter((m) => m.status !== 'borrado')
      .filter((m) => matchesWords(`${m.firstName} ${m.lastName} ${m.memberNumber ?? ''}`, words))
      .sort((a, b) => `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`, 'es'))
      .slice(0, 50);
  }
  async membersWithNumber(number: string) {
    return [...this.members.values()].filter((m) => m.memberNumber === number).sort((a, b) => a.requestedAt - b.requestedAt || a.id.localeCompare(b.id));
  }
  async numbersInUse(numbers: ReadonlyArray<string>) {
    const all = [...this.members.values()].map((m) => m.memberNumber);
    return Object.fromEntries(numbers.map((n) => [n, all.filter((x) => x === n).length]));
  }
  async insertMember(member: Member) {
    // En la muestra se vuelve con el mismo identificador tras borrar la cuenta; en la real, Google da uno nuevo.
    if ((this.members.get(member.id)?.status ?? 'borrado') !== 'borrado') return false;
    this.members.set(member.id, member);
    return true;
  }
  async updateMember(id: string, from: ReadonlyArray<MemberStatus>, patch: Partial<Member>, role?: MemberRole) {
    const m = this.members.get(id);
    if (!m || !from.includes(m.status) || (role && m.role !== role)) return false;
    this.members.set(id, { ...m, ...patch });
    return true;
  }
  async setInitialElo(id: string, elo: number) {
    const m = this.members.get(id);
    const adjusted = this.levels.some((l) => l.memberId === id && l.outcome === 'ajuste');
    if (!m || m.rated > 0 || adjusted || !['pendiente', 'aprobado'].includes(m.status)) return false;
    this.members.set(id, { ...m, elo });
    return true;
  }
  async adjustElo({ memberId, before, after, reason }: LevelAdjustment) {
    const m = this.members.get(memberId);
    if (m?.status !== 'aprobado' || m.elo !== before) return false;
    this.members.set(memberId, { ...m, elo: after });
    this.levels = [...this.levels, { memberId, before, after, outcome: 'ajuste', matchId: null, createdAt: this.clock(), reason }];
    return true;
  }
  async forget(id: string) {
    const m = this.members.get(id);
    this.notices = this.notices.filter((n) => n.memberId !== id && !n.href.endsWith(`&socio=${id}`));
    this.levels = this.levels.filter((l) => l.memberId !== id);
    this.log = this.log.filter((e) => e.memberId !== id);
    this.photos.delete(id);
    this.devices = this.devices.filter((d) => d.memberId !== id);
    this.social.forget(id);
    this.chat.forget(id);
    for (const x of this.matches.values()) {
      const others = <E extends { memberId: string }>(list: ReadonlyArray<E>) => list.filter((e) => e.memberId !== id);
      this.matches.set(x.id, {
        ...x, waiting: others(x.waiting), missed: others(x.missed), invites: others(x.invites).filter((i) => i.by !== id),
        known: x.known.filter((k) => k !== id), barred: x.barred.filter((k) => k !== id),
      });
    }
    if (!m) return;
    this.members.set(id, {
      ...m, status: 'borrado', role: 'socio', firstName: null, lastName: null, memberNumber: null, gender: 'nd', email: null,
      elo: null, rated: 0, played: 0, won: 0, mail: false, photo: null, reason: null, privacyAt: undefined, quiet: undefined,
    });
  }

  async getMatch(id: string) { return this.matches.get(id) ?? null; }
  async getMatchByCode(code: string) { return [...this.matches.values()].find((m) => m.code === code) ?? null; }
  async listScheduled(from: string, to: string, viewerId: string) {
    return [...this.matches.values()]
      .filter((m) => m.status === 'programado' && m.day >= from && m.day <= to)
      .filter((m) => m.visibility === 'abierto' || plays(m, viewerId))
      .sort(byStart);
  }
  async listForMember(memberId: string) {
    return [...this.matches.values()].filter((m) => active(m) && plays(m, memberId)).sort(byStart);
  }
  async listInReview() {
    return [...this.matches.values()].filter((m) => m.status === 'en_revision')
      .sort((a, b) => (a.reviewAt ?? 0) - (b.reviewAt ?? 0));
  }
  async listDue(now: number, limit: number) {
    return [...this.matches.values()].filter((m) => (nextAt(m) ?? Infinity) <= now).slice(0, limit);
  }
  async courtsTaken(day: string) {
    const booked = [...this.matches.values()].filter((m) => active(m) && m.day === day && m.court.number);
    return booked.reduce<Record<string, number[]>>(
      (acc, m) => ({ ...acc, [m.time]: [...(acc[m.time] ?? []), m.court.number as number] }), {},
    );
  }

  async clubStats(now: number): Promise<ClubStats> {
    const members = [...this.members.values()];
    const byStatus: Record<MemberStatus, number> = { pendiente: 0, aprobado: 0, rechazado: 0, suspendido: 0, borrado: 0 };
    for (const m of members) byStatus[m.status] += 1;
    const approved = members.filter((m) => m.status === 'aprobado');
    const gender: Record<Gender, number> = { mujer: 0, hombre: 0, nd: 0 };
    for (const m of approved) gender[m.gender] += 1;

    const cut30 = addDays(dayOf(now), -30);
    const cut90 = addDays(dayOf(now), -90);
    const all = [...this.matches.values()].filter(played);
    const within30 = all.filter((m) => m.day >= cut30);
    const kind30: Record<MatchKind, number> = { todos: 0, femenino: 0, masculino: 0, mixto: 0 };
    const court30: Record<CourtState, number> = { sin_reservar: 0, reservada: 0, no_conseguida: 0 };
    let amistosos30 = 0;
    for (const m of within30) {
      kind30[m.kind] += 1;
      court30[m.court.state] += 1;
      if (m.friendly) amistosos30 += 1;
    }
    const short = [...this.matches.values()].filter((m) => m.status === 'cancelado' && m.players.length < 4 && !m.fixture
      && m.day >= cut30 && m.day <= dayOf(now));
    return {
      byStatus,
      gender,
      withPhoto: approved.filter((m) => m.photo !== null).length,
      withMail: approved.filter((m) => m.mail).length,
      measured: approved.filter((m) => m.rated >= PROVISIONAL_MATCHES).length,
      elos: approved.flatMap((m) => (m.elo === null ? [] : [m.elo])),
      matches30: within30.length,
      matches90: all.filter((m) => m.day >= cut90).length,
      reserved30: within30.filter((m) => m.court.state === 'reservada').length,
      short30: short.length,
      kind30,
      amistosos30,
      competitivos30: within30.length - amistosos30,
      court30,
    };
  }

  async activity(from: string) {
    const since = instant(from, '00:00');
    const all = [...this.matches.values()];
    return {
      first: all.length > 0 ? Math.min(...all.map((m) => m.createdAt)) : null,
      matches: all.filter((m) => m.day >= from || m.createdAt >= since),
      approved: [...this.members.values()].flatMap(({ id, status, decidedAt }) => (
        status === 'aprobado' && decidedAt !== null && decidedAt >= since ? [{ id, at: decidedAt }] : [])),
    };
  }

  async commit({ match, expected, notices, levels }: Commit): Promise<CommitResult> {
    const current = this.matches.get(match.id);
    if (expected === null ? current : current?.version !== expected) return 'conflicto';
    const rest = [...this.matches.values()].filter((m) => m.id !== match.id && active(m) && m.day === match.day);
    if (active(match)) {
      if (rest.some((m) => match.players.some((p) => plays(m, p.memberId)))) return 'dia_ocupado';
      const sameCourt = (m: Match) => m.time === match.time && m.court.number === match.court.number;
      if (match.court.number && rest.some(sameCourt)) return 'pista_ocupada';
    }
    const twin = (m: Match) => active(m) && m.id !== match.id && m.repeatOf === match.repeatOf;
    if (match.repeatOf && active(match) && [...this.matches.values()].some(twin)) return 'ya_repetido';
    if (levels.some((l) => this.members.get(l.memberId)?.elo !== l.before)) return 'conflicto';

    const now = this.clock();
    this.matches.set(match.id, { ...match, version: expected === null ? match.version : expected + 1 });
    for (const l of levels) {
      const m = this.members.get(l.memberId) as Member;
      this.members.set(m.id, {
        ...m, elo: l.after, played: m.played + 1,
        rated: m.rated + (l.outcome === 'empata' ? 0 : 1), won: m.won + (l.outcome === 'gana' ? 1 : 0),
      });
    }
    this.levels = [...this.levels, ...levels.map((l) => ({ ...l, matchId: match.id, createdAt: now }))];
    if (match.status !== 'programado' || match.players.length >= 4) {
      const stale = (n: StoredNotice) => QUEUED.includes(n.pushState) && n.href === `/app/partidos/${match.id}` && OFFERS.includes(n.kind);
      this.notices = this.notices.map((n) => (stale(n) ? { ...n, pushState: 'no' } : n));
    }
    for (const n of notices) await this.addNotice(n, false);
    return 'ok';
  }

  async levelsOf(memberId: string, limit: number) {
    return this.levels.filter((l) => l.memberId === memberId).toReversed().slice(0, limit);
  }
  async levelsIn(matchIds: ReadonlyArray<string>) {
    return this.levels.flatMap((l) => (l.matchId !== null && matchIds.includes(l.matchId) ? [l] : []));
  }

  async listNotices(memberId: string, limit: number) {
    return this.notices.filter((n) => n.memberId === memberId).toReversed().slice(0, limit);
  }
  async countUnread(memberId: string) {
    return this.notices.filter((n) => n.memberId === memberId && !n.readAt).length;
  }
  async markRead(memberId: string, id: string) {
    const now = this.clock();
    this.notices = this.notices.map((n) =>
      n.memberId === memberId && !n.readAt && (id === 'todos' || n.id === id) ? { ...n, readAt: now } : n);
  }
  async addNotice(draft: Commit['notices'][number], force: boolean) {
    const m = this.members.get(draft.to);
    if (!m || m.status === 'borrado') return;
    const hasDevice = this.devices.some((d) => d.memberId === m.id);
    const topic = topicOf(draft.kind);
    const hushed = topic !== null && (m.quiet ?? []).includes(topic);
    const wantsMail = draft.mail && (force || (m.mail && !hasDevice && !hushed)) && Boolean(m.email);
    const { push = null } = draft;
    const older = (n: StoredNotice) => push && !hushed && n.memberId === m.id && n.href === draft.href && QUEUED.includes(n.pushState);
    this.notices = [...this.notices.map((n) => (older(n) ? { ...n, pushState: 'no' } : n)), {
      id: randomUUID(), memberId: m.id, kind: draft.kind, text: draft.text, href: draft.href,
      readAt: null, createdAt: this.clock(), mailState: wantsMail ? 'pendiente' : 'no', mailAt: this.clock(),
      pushText: push?.text ?? null, pushState: push && hasDevice && !hushed ? 'pendiente' : 'no', pushAt: push && pushAt(push, this.clock()),
    }];
  }
  async claimMail(limit: number): Promise<ReadonlyArray<OutgoingMail>> {
    const now = this.clock();
    const picked = this.notices.filter((n) => QUEUED.includes(n.mailState) && n.mailAt <= now)
      .toSorted((a, b) => a.mailAt - b.mailAt).slice(0, limit);
    const ids = picked.map((n) => n.id);
    this.notices = this.notices.map((n) => (ids.includes(n.id) ? { ...n, mailState: 'enviando', mailAt: now + MAIL_LEASE_MS } : n));
    const notices = picked.flatMap((n) => {
      const { email, firstName = null } = this.members.get(n.memberId) ?? {};
      return email ? [{ id: n.id, email, body: n.text, href: n.href, kind: n.kind, firstName }] : [];
    });
    return [...notices, ...await this.farewells.claim(limit - picked.length)];
  }
  async mailDone(id: string, state: MailState) {
    this.notices = this.notices.map((n) => (n.id === id
      ? { ...n, mailState: state, mailAt: state === 'pendiente' ? this.clock() + RETRY_MS : n.mailAt } : n));
    await this.farewells.done(id, state);
  }
  async releaseMail(ids: ReadonlyArray<string>) {
    const now = this.clock();
    this.notices = this.notices.map((n) => (ids.includes(n.id) ? { ...n, mailState: 'pendiente', mailAt: now } : n));
    await this.farewells.release(ids);
  }

  async logAdmin(entry: AdminLogDraft) {
    this.log = [{ ...entry, createdAt: this.clock() }, ...this.log];
  }
  async adminLog(limit: number) { return this.log.slice(0, limit); }

  async saveDevice(memberId: string, device: Device) {
    const rest = this.devices.filter((d) => d.endpoint !== device.endpoint);
    const mine = [{ ...device, memberId }, ...rest.filter((d) => d.memberId === memberId)].slice(0, MAX_DEVICES);
    this.devices = [...mine, ...rest.filter((d) => d.memberId !== memberId)];
  }
  async hasDevice(memberId: string, endpoint: string) {
    return this.devices.some((d) => d.memberId === memberId && d.endpoint === endpoint);
  }
  async removeDevice(endpoint: string, memberId?: string) {
    this.devices = this.devices.filter((d) => d.endpoint !== endpoint || (memberId !== undefined && d.memberId !== memberId));
  }
  async claimPush(now: number, limit: number): Promise<ReadonlyArray<OutgoingPush>> {
    const picked = this.notices.filter((n) => QUEUED.includes(n.pushState) && (n.pushAt ?? Infinity) <= now
      && (n.pushAt ?? 0) > now - 12 * HOUR && n.createdAt > now - DAY_MS).slice(0, limit);
    const ids = picked.map((n) => n.id);
    this.notices = this.notices.map((n) => (ids.includes(n.id) ? { ...n, pushState: 'enviando', pushAt: now + PUSH_LEASE_MS } : n));
    return picked.map((n) => ({
      id: n.id, body: n.pushText ?? '', tag: n.href,
      devices: this.devices.filter((d) => d.memberId === n.memberId).map(({ endpoint, p256dh, auth }) => ({ endpoint, p256dh, auth })),
    }));
  }
  async pushDone(id: string, state: MailState) {
    this.notices = this.notices.map((n) => (n.id === id && n.pushState === 'enviando' ? { ...n, pushState: state, pushAt: state === 'pendiente' ? this.clock() + RETRY_MS : n.pushAt } : n));
  }
  async getVapid() { return this.vapid; }
  async initVapid(keys: VapidKeys) {
    this.vapid ??= keys;
    return this.vapid;
  }

  async getHours() { return this.hours; }
  async setHours(hours: ReadonlyArray<string>) { this.hours = hours; }

  async savePhoto(memberId: string, webp: Uint8Array) {
    this.photos.set(memberId, webp);
    return String(this.clock());
  }
  async readPhoto(memberId: string) { return this.photos.get(memberId) ?? null; }
  async deletePhoto(memberId: string) { this.photos.delete(memberId); }

  async recordRun(at: number) { this.lastRun = at; }
  async health(now: number) {
    const stuck = (n: StoredNotice) => QUEUED.includes(n.mailState) && n.createdAt < now - HOUR && n.createdAt > now - DAY_MS;
    return { lastRun: this.lastRun, stuckMail: this.notices.filter(stuck).length };
  }

  async purge(now: number) {
    const limit = now - 90 * DAY_MS;
    this.notices = this.notices.filter((n) => n.createdAt >= limit);
    this.log = this.log.filter((e) => e.createdAt >= now - 365 * DAY_MS);
    this.social.purge(now);
    this.chat.purge(now);
    this.farewells.purge(now);
    return [...this.members.values()]
      .filter((m) => m.status === 'rechazado' && (m.decidedAt ?? now) < limit).map((m) => m.id);
  }
}
