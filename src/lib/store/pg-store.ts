import { z } from 'zod';
import { MAX_DEVICES, type Device } from '@/lib/domain/device';
import { PROVISIONAL_MATCHES } from '@/lib/domain/level';
import type { NoticeDraft } from '@/lib/domain/match';
import type { MemberRole } from '@/lib/domain/roles';
import { addDays, dayOf, instant } from '@/lib/domain/time';
import { dropExpired } from '../../../scripts/backup.mjs';
import type { Db } from './db';
import { MATCH, MEMBER } from './sql';
import { PgChat } from './pg-chat';
import { PgCompetitions } from './pg-competitions';
import { PgFarewells } from './pg-farewells';
import { PgSocial } from './pg-social';
import { adminLogFrom, commitPayload, entryFrom, levelFrom, matchFrom, memberFrom, memberPatchRow, memberRow, noticeFrom, noticeRow } from './rows';
import { searchWords } from './search';
import {
  DEFAULT_HOURS, RETRY_MS,
  type AdminLogDraft, type ChatStore, type ClubStats, type Commit, type CommitResult, type CompetitionStore, type LevelAdjustment, type MailState, type Member, type MemberPatch, type MemberStatus, type OutgoingMail, type OutgoingPush, type SocialStore, type Store, type VapidKeys,
} from './types';

type Row = Record<string, unknown>;
const iso = (ms: number): string => new Date(ms).toISOString();

const LEVEL = 'select to_jsonb(l) as r from club_level_changes l';

/** Los identificadores llegan en la dirección: uno mal escrito es «no existe», no un error. */
const isId = (id: string): boolean => z.guid().safeParse(id).success;

/** Quien lo llama ya ha comprobado quién pide. */
export class PgStore implements Store {
  readonly social: SocialStore;
  readonly chat: ChatStore;
  readonly competitions: CompetitionStore;
  readonly farewells: PgFarewells;
  constructor(private readonly db: Db, private readonly clock: () => number = Date.now) {
    this.social = new PgSocial(db);
    this.chat = new PgChat(db);
    this.competitions = new PgCompetitions(db, clock);
    this.farewells = new PgFarewells(db, clock);
  }

  private async all(sql: string, ...params: unknown[]): Promise<Row[]> {
    return (await this.db.query(sql, params)).rows;
  }
  private async list<T>(from: (r: Row) => T, sql: string, ...params: unknown[]): Promise<T[]> {
    return (await this.all(sql, ...params)).map((row) => from(row.r as Row));
  }

  async getMember(id: string) {
    if (!isId(id)) return null;
    return (await this.list(memberFrom, `${MEMBER} where id = $1`, id))[0] ?? null;
  }
  async getMembers(ids: ReadonlyArray<string>) {
    return ids.length === 0 ? [] : this.list(memberFrom, `${MEMBER} where id = any($1::uuid[])`, [...new Set(ids)]);
  }
  async membersByEmail(emails: ReadonlyArray<string>) {
    return emails.length === 0 ? [] : this.list(memberFrom, `${MEMBER} where email = any($1::text[])`, [...emails]);
  }
  membersByStatus(status: MemberStatus) {
    return this.list(memberFrom, `${MEMBER} where status = $1 order by requested_at limit 200`, status);
  }
  membersWithRole() {
    return this.list(memberFrom, `${MEMBER} where role <> 'socio' and status = 'aprobado' order by first_name, last_name`);
  }
  searchMembers(text: string) {
    return this.list(memberFrom,
      `${MEMBER} where status <> 'borrado' and search like all($1::text[]) order by first_name, last_name limit 50`,
      searchWords(text).map((w) => `%${w}%`));
  }
  membersWithNumber(number: string) {
    return this.list(memberFrom, `${MEMBER} where member_number = $1 order by requested_at, id`, number);
  }
  async numbersInUse(numbers: ReadonlyArray<string>) {
    const found = await this.all(
      'select member_number as n, count(*)::int as uses from club_members where member_number = any($1::text[]) group by 1', [...numbers]);
    return Object.fromEntries(found.map((r) => [String(r.n), Number(r.uses)]));
  }
  async insertMember(member: Member) {
    const row = memberRow(member);
    const columns = Object.keys(row);
    const added = await this.all(
      `insert into club_members (${columns.join(', ')}) values (${columns.map((_, i) => `$${i + 1}`).join(', ')})
       on conflict (id) do nothing returning id`, ...Object.values(row));
    return added.length === 1;
  }
  async updateMember(id: string, from: ReadonlyArray<MemberStatus>, patch: MemberPatch, role?: MemberRole) {
    // Los nombres de columna salen de una lista fija (rows.ts), nunca de lo que envía el navegador.
    const row = memberPatchRow(patch);
    const sets = Object.keys(row).map((column, i) => `${column} = $${i + 4}`);
    if (sets.length === 0) return false;
    return (await this.all(`update club_members set ${sets.join(', ')} where id = $1 and status = any($2::text[])
      and ($3::text is null or role = $3) returning id`, id, [...from], role ?? null, ...Object.values(row))).length === 1;
  }
  async setInitialElo(id: string, elo: number) {
    return (await this.all(
      `update club_members set elo = $2 where id = $1 and rated = 0 and status in ('pendiente','aprobado')
        and not exists (select 1 from club_level_adjustments where member_id = $1) returning id`, id, elo)).length === 1;
  }
  async adjustElo({ memberId, adminId, before, after, reason }: LevelAdjustment) {
    return (await this.all(`with changed as (
        update club_members set elo = $4 where id = $1 and elo = $3 and status = 'aprobado' returning id)
      insert into club_level_adjustments (member_id, admin_id, before, after, reason) select id, $2, $3, $4, $5 from changed returning id`,
      memberId, adminId, before, after, reason)).length === 1;
  }
  async forget(id: string) {
    await this.all('select club_forget($1)', id);
  }

  async getMatch(id: string) {
    if (!isId(id)) return null;
    return (await this.list(matchFrom, `${MATCH} where m.id = $1`, id))[0] ?? null;
  }
  async getMatchByCode(code: string) {
    return (await this.list(matchFrom, `${MATCH} where m.code = $1`, code))[0] ?? null;
  }
  listScheduled(from: string, to: string, viewerId: string) {
    return this.list(matchFrom, `${MATCH} where m.status = 'programado' and m.day between $1 and $2
      and (m.visibility = 'abierto' or exists (select 1 from club_match_players p where p.match_id = m.id and p.member_id = $3))
      order by m.day, m.time limit 500`, from, to, viewerId);
  }
  listForMember(memberId: string) {
    return this.list(matchFrom, `${MATCH} where m.id in (
      select match_id from club_match_players where member_id = $1 and active order by day desc limit 200) order by m.day, m.time`, memberId);
  }
  listInReview() {
    return this.list(matchFrom, `${MATCH} where m.status = 'en_revision' order by m.review_at`);
  }
  listDue(now: number, limit: number) {
    return this.list(matchFrom, `${MATCH} where m.next_at <= $1 order by m.next_at limit $2`, iso(now), limit);
  }
  async courtsTaken(day: string) {
    const found = await this.all(`select time, array_agg(court_number order by court_number) as courts from club_matches
      where day = $1 and court_state = 'reservada' and status <> 'cancelado' group by time`, day);
    return Object.fromEntries(found.map((r) => [String(r.time), r.courts as number[]]));
  }
  async clubStats(now: number): Promise<ClubStats> {
    const cut30 = addDays(dayOf(now), -30);
    const cut90 = addDays(dayOf(now), -90);
    const n = (v: unknown): number => Number(v);
    const [m] = await this.all(
      `select
         count(*) filter (where status = 'pendiente')::int as pendiente,
         count(*) filter (where status = 'aprobado')::int as aprobado,
         count(*) filter (where status = 'rechazado')::int as rechazado,
         count(*) filter (where status = 'suspendido')::int as suspendido,
         count(*) filter (where status = 'borrado')::int as borrado,
         count(*) filter (where status = 'aprobado' and gender = 'mujer')::int as mujer,
         count(*) filter (where status = 'aprobado' and gender = 'hombre')::int as hombre,
         count(*) filter (where status = 'aprobado' and gender = 'nd')::int as nd,
         count(*) filter (where status = 'aprobado' and photo is not null)::int as with_photo,
         count(*) filter (where status = 'aprobado' and mail)::int as with_mail,
         count(*) filter (where status = 'aprobado' and rated >= $1)::int as measured
       from club_members`, PROVISIONAL_MATCHES);
    const elos = await this.all(`select elo from club_members where status = 'aprobado' and elo is not null order by elo`);
    const [g] = await this.all(
      `select
         count(*) filter (where day >= $1::date)::int as m30,
         count(*) filter (where day >= $2::date)::int as m90,
         count(*) filter (where day >= $1::date and court_state = 'reservada')::int as reserved30,
         count(*) filter (where day >= $1::date and kind = 'todos')::int as k_todos,
         count(*) filter (where day >= $1::date and kind = 'femenino')::int as k_fem,
         count(*) filter (where day >= $1::date and kind = 'masculino')::int as k_mas,
         count(*) filter (where day >= $1::date and kind = 'mixto')::int as k_mix,
         count(*) filter (where day >= $1::date and coalesce((extra ->> 'friendly')::boolean, false))::int as amistosos,
         count(*) filter (where day >= $1::date and court_state = 'sin_reservar')::int as c_sin,
         count(*) filter (where day >= $1::date and court_state = 'no_conseguida')::int as c_no
       from club_matches where status not in ('programado', 'cancelado')`, cut30, cut90);
    const [s] = await this.all(
      `select count(*)::int as short from club_matches m
       where m.status = 'cancelado' and m.day between $1::date and $2::date and coalesce(m.extra -> 'fixture', 'null') = 'null'
         and (select count(*) from club_match_players p where p.match_id = m.id) < 4`, cut30, dayOf(now));
    return {
      byStatus: { pendiente: n(m.pendiente), aprobado: n(m.aprobado), rechazado: n(m.rechazado), suspendido: n(m.suspendido), borrado: n(m.borrado) },
      gender: { mujer: n(m.mujer), hombre: n(m.hombre), nd: n(m.nd) },
      withPhoto: n(m.with_photo),
      withMail: n(m.with_mail),
      measured: n(m.measured),
      elos: elos.map((r) => Number(r.elo)),
      matches30: n(g.m30),
      matches90: n(g.m90),
      reserved30: n(g.reserved30),
      short30: n(s.short),
      kind30: { todos: n(g.k_todos), femenino: n(g.k_fem), masculino: n(g.k_mas), mixto: n(g.k_mix) },
      amistosos30: n(g.amistosos),
      competitivos30: n(g.m30) - n(g.amistosos),
      court30: { sin_reservar: n(g.c_sin), reservada: n(g.reserved30), no_conseguida: n(g.c_no) },
    };
  }

  async activity(from: string) {
    const [matches, approved, [first]] = await Promise.all([
      this.list(matchFrom, `${MATCH} where m.day >= $1::date or m.created_at >= $2`, from, iso(instant(from, '00:00'))),
      this.all(`select id, decided_at from club_members where status = 'aprobado' and decided_at >= $1`, iso(instant(from, '00:00'))),
      this.all('select min(created_at) as at from club_matches'),
    ]);
    return {
      matches, approved: approved.map((r) => ({ id: String(r.id), at: new Date(r.decided_at as string).getTime() })),
      first: first.at ? new Date(first.at as string).getTime() : null,
    };
  }

  async commit(change: Commit) {
    const [row] = await this.all('select club_commit($1::jsonb) as r', JSON.stringify(commitPayload(change, this.clock())));
    return row.r as CommitResult;
  }

  levelsOf(memberId: string, limit: number) {
    return this.list(entryFrom, `select to_jsonb(l) as r from (
        select match_id, member_id, before, after, outcome, created_at, null::text as reason from club_level_changes where member_id = $1
        union all
        select null, member_id, before, after, 'ajuste', created_at, reason from club_level_adjustments where member_id = $1
      ) l order by l.created_at desc limit $2`, memberId, limit);
  }
  async levelsIn(matchIds: ReadonlyArray<string>) {
    return matchIds.length === 0 ? [] : this.list(levelFrom, `${LEVEL} where match_id = any($1::uuid[])`, [...matchIds]);
  }

  listNotices(memberId: string, limit: number) {
    return this.list(noticeFrom,
      'select to_jsonb(n) as r from club_notices n where member_id = $1 order by created_at desc limit $2', memberId, limit);
  }
  async countUnread(memberId: string) {
    const [row] = await this.all('select count(*)::int as n from club_notices where member_id = $1 and read_at is null', memberId);
    return Number(row.n);
  }
  async markRead(memberId: string, id: string) {
    await this.all(
      `update club_notices set read_at = now() where member_id = $1 and read_at is null and ($2 = 'todos' or id::text = $2)`, memberId, id);
  }
  async addNotice(draft: NoticeDraft, force: boolean) {
    await this.all('select club_notify($1::jsonb, $2)', JSON.stringify([noticeRow(draft, this.clock())]), force);
  }
  async claimMail(limit: number) {
    const notices = (await this.all(`select c.*, n.kind, m.first_name as "firstName" from club_claim_mail($1) c
      join club_notices n on n.id = c.id join club_members m on m.id = n.member_id`, limit)) as unknown as OutgoingMail[];
    return [...notices, ...await this.farewells.claim(limit - notices.length)];
  }
  async mailDone(id: string, state: MailState) {
    await this.all(`update club_notices set mail_state = $2,
      mail_at = case when $2 = 'pendiente' then now() + $3 * interval '1 millisecond' else mail_at end where id = $1`, id, state, RETRY_MS);
    await this.farewells.done(id, state);
  }
  async releaseMail(ids: ReadonlyArray<string>) {
    await this.all(`update club_notices set mail_state = 'pendiente', mail_at = now() where id = any($1::uuid[])`, [...ids]);
    await this.farewells.release(ids);
  }

  async logAdmin({ adminId, action, memberId, detail }: AdminLogDraft) {
    await this.all('insert into club_admin_log (admin_id, action, member_id, detail, created_at) values ($1, $2, $3, $4, $5)',
      adminId, action, memberId, detail, iso(this.clock()));
  }
  adminLog(limit: number) {
    return this.list(adminLogFrom, 'select to_jsonb(l) as r from club_admin_log l order by id desc limit $1', limit);
  }

  async saveDevice(memberId: string, { endpoint, p256dh, auth }: Device, sessionHash: Uint8Array | null) {
    await this.all(`insert into club_devices (endpoint, member_id, p256dh, auth, session_hash) values ($1, $2, $3, $4, $5)
      on conflict (endpoint) do update set member_id = excluded.member_id, p256dh = excluded.p256dh, auth = excluded.auth,
        session_hash = excluded.session_hash, created_at = now()`, endpoint, memberId, p256dh, auth, sessionHash);
    await this.all(`delete from club_devices where endpoint in (
      select endpoint from club_devices where member_id = $1 order by created_at desc offset $2)`, memberId, MAX_DEVICES);
  }
  async hasDevice(memberId: string, endpoint: string) {
    return (await this.all('select 1 from club_devices where member_id = $1 and endpoint = $2', memberId, endpoint)).length === 1;
  }
  async removeDevice(endpoint: string, memberId?: string) {
    await this.all('delete from club_devices where endpoint = $1 and ($2::uuid is null or member_id = $2)', endpoint, memberId ?? null);
  }
  async claimPush(now: number, limit: number) {
    return (await this.all('select * from club_claim_push($1, $2)', iso(now), limit)) as unknown as OutgoingPush[];
  }
  async pushDone(id: string, state: MailState) {
    // Si falla, se reintenta más tarde para que no tape a los demás. Si otro lo ha sustituido mientras salía, ya no vuelve.
    await this.all(`update club_notices set push_state = $2,
      push_at = case when $2 = 'pendiente' then $3::timestamptz else push_at end where id = $1 and push_state = 'enviando'`, id, state, iso(this.clock() + RETRY_MS));
  }
  async getVapid() {
    const [row] = await this.all(`select value from club_settings where key = 'vapid'`);
    return row ? (row.value as VapidKeys) : null;
  }
  async initVapid(keys: VapidKeys) {
    await this.all(`insert into club_settings (key, value) values ('vapid', $1::jsonb) on conflict (key) do nothing`, JSON.stringify(keys));
    return (await this.getVapid()) ?? keys;
  }

  async getHours() {
    const [row] = await this.all(`select value from club_settings where key = 'horas'`);
    return Array.isArray(row?.value) ? (row.value as string[]) : DEFAULT_HOURS;
  }
  async setHours(hours: ReadonlyArray<string>) {
    await this.all(`insert into club_settings (key, value) values ('horas', $1::jsonb)
      on conflict (key) do update set value = excluded.value`, JSON.stringify(hours));
  }

  async savePhoto(memberId: string, webp: Uint8Array) {
    await this.all(`insert into club_photos (member_id, webp) values ($1, $2)
      on conflict (member_id) do update set webp = excluded.webp`, memberId, Buffer.from(webp));
    return String(Date.now());
  }
  async readPhoto(memberId: string) {
    const [row] = await this.all('select webp from club_photos where member_id = $1', memberId);
    return row ? new Uint8Array(row.webp as Uint8Array) : null;
  }
  async deletePhoto(memberId: string) {
    await this.all('delete from club_photos where member_id = $1', memberId);
  }

  async recordRun(at: number) {
    await this.all(`insert into club_settings (key, value) values ('ultima_tarea', $1::jsonb)
      on conflict (key) do update set value = excluded.value`, JSON.stringify(at));
  }
  async health(now: number) {
    const [row] = await this.all(`select (select value from club_settings where key = 'ultima_tarea') as run,
      (select count(*)::int from club_notices where mail_state in ('pendiente', 'enviando')
        and created_at < $1::timestamptz - interval '1 hour' and created_at > $1::timestamptz - interval '1 day') as stuck`, iso(now));
    return { lastRun: row.run === null ? null : Number(row.run), stuckMail: Number(row.stuck) };
  }

  async purge(now: number) {
    const expired = (await this.all('select club_purge($1) as id', iso(now))).map((r) => String(r.id));
    await this.farewells.purge(now);
    try {
      await dropExpired(this.db, now);
    } catch (e: unknown) {
      // No puede parar el borrado de cuentas ni los correos: se reintenta en la siguiente pasada.
      console.error('[copias]', e instanceof Error ? e.message : e);
    }
    return expired;
  }
}
