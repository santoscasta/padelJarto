import type { Absence } from '@/lib/domain/absences';
import type { Availability, SlotKey, Wish } from '@/lib/domain/availability';
import type { CompetitionState, CompetitionStatus } from '@/lib/domain/competition/types';
import type { Device } from '@/lib/domain/device';
import type { LeaveReason } from '@/lib/domain/farewell';
import type { CourtState, Gender, Match, MatchKind, NoticeDraft } from '@/lib/domain/match';
import type { LevelChange } from '@/lib/domain/rating';
import type { AdminAction, MemberRole } from '@/lib/domain/roles';
import type { Topic } from '@/lib/domain/notice-topic';
import type { Clock, Day } from '@/lib/domain/time';

export type MemberStatus = 'pendiente' | 'aprobado' | 'rechazado' | 'suspendido' | 'borrado';

export type Member = Readonly<{
  id: string;
  status: MemberStatus;
  /** Cargo nombrado desde la app. Para saber qué puede hacer alguien, usa `roleOf`. */
  role: MemberRole;
  firstName: string | null;
  lastName: string | null;
  memberNumber: string | null;
  gender: Gender;
  email: string | null;
  elo: number | null;
  /** Partidos cerrados con ganador: los que cuentan para la fiabilidad. */
  rated: number;
  played: number;
  won: number;
  mail: boolean;
  photo: string | null;
  reason: string | null;
  requestedAt: number;
  decidedAt: number | null;
  /** Cuándo aceptó la política de privacidad y dijo ser mayor de edad. En las altas antiguas no consta. */
  privacyAt?: number;
  /** Temas que no quiere en el móvil ni en el correo. Falta si no ha apagado ninguno. */
  quiet?: ReadonlyArray<Topic>;
}>;

export type MemberPatch = Partial<Omit<Member, 'id' | 'elo' | 'rated' | 'played' | 'won'>>;

/** Retrato agregado del club. Todo son recuentos; `elos` son los niveles de los aprobados para la media y el reparto. */
export type ClubStats = Readonly<{
  /** Socios por estado, incluidos los de baja. */
  byStatus: Readonly<Record<MemberStatus, number>>;
  /** Solo sobre socios aprobados. */
  gender: Readonly<Record<Gender, number>>;
  withPhoto: number;
  withMail: number;
  /** Aprobados con nivel medido (rated ≥ 10), no provisional. */
  measured: number;
  /** ELO de cada aprobado que lo tiene; para media y reparto por banda. */
  elos: ReadonlyArray<number>;
  /** Partidos jugados en los últimos 30 y 90 días: ni los cancelados ni los que están por jugar. */
  matches30: number;
  matches90: number;
  /** De los de 30 días, cuántos acabaron con pista reservada. */
  reserved30: number;
  /** Cancelados de los últimos 30 días, hasta hoy, a los que les faltaba gente. Sin contar los cruces. */
  short30: number;
  kind30: Readonly<Record<MatchKind, number>>;
  amistosos30: number;
  competitivos30: number;
  court30: Readonly<Record<CourtState, number>>;
}>;

/** De dónde salen los indicadores. `first`: cuándo se creó el primer partido de todos. */
export type Activity = Readonly<{ first: number | null; matches: ReadonlyArray<Match>; approved: ReadonlyArray<Readonly<{ id: string; at: number }>> }>;

export type Notice = Readonly<{
  id: string;
  kind: string;
  text: string;
  href: string;
  readAt: number | null;
  createdAt: number;
}>;

export type MatchLevel = LevelChange & Readonly<{ matchId: string; createdAt: number }>;
/** `reason`: null en los ajustes hechos antes de que se guardara. Solo lo ve la persona a quien se le ajustó. */
export type AdjustmentEntry = Omit<LevelChange, 'outcome'> & Readonly<{ outcome: 'ajuste'; matchId: null; createdAt: number; reason: string | null }>;
export type LevelEntry = MatchLevel | AdjustmentEntry;
export type LevelAdjustment = Readonly<{ memberId: string; adminId: string; before: number; after: number; reason: string }>;
export type CommitResult = 'ok' | 'conflicto' | 'dia_ocupado' | 'pista_ocupada' | 'ya_repetido';
export type Commit = Readonly<{
  match: Match;
  /** Versión que se leyó, o null si el partido es nuevo. */
  expected: number | null;
  notices: ReadonlyArray<NoticeDraft>;
  levels: ReadonlyArray<LevelChange>;
}>;
/** «pendiente» lo devuelve a la cola para otro intento. */
export type MailState = 'enviado' | 'fallido' | 'pendiente';
export type OutgoingMail = Readonly<{
  id: string; email: string; body: string; href: string; kind: string; firstName: string | null;
}>;
export type OutgoingPush = Readonly<{ id: string; body: string; tag: string; devices: ReadonlyArray<Device> }>;
/** Por qué se ha ido alguien. No dice quién. */
export type LeaveAnswer = Readonly<{ reason: LeaveReason; comment: string | null; day: Day }>;
/** Tras un fallo pasajero, cuánto se espera para volver a intentar un correo o un aviso. */
export const RETRY_MS = 10 * 60_000;

/** Algo que ha hecho el equipo. `memberId`: sobre quién, si es sobre una persona. */
export type AdminLogDraft = Readonly<{ adminId: string; action: AdminAction; memberId: string | null; detail: string | null }>;
export type AdminLogEntry = AdminLogDraft & Readonly<{ createdAt: number }>;

/** `stuckMail`: correos de hoy que llevan más de una hora en cola. */
export type Health = Readonly<{ lastRun: number | null; stuckMail: number }>;

export type VapidKeys = Readonly<{ publicKey: string; privateKey: string }>;

/** Avisos en el móvil. */
export interface PushStore {
  /** Guarda el dispositivo mientras dure esa sesión y olvida los más antiguos si la persona tiene demasiados. */
  saveDevice(memberId: string, device: Device, sessionHash: Uint8Array | null): Promise<void>;
  hasDevice(memberId: string, endpoint: string): Promise<boolean>;
  /** Con `memberId`, solo si es suyo. */
  removeDevice(endpoint: string, memberId?: string): Promise<void>;
  claimPush(now: number, limit: number): Promise<ReadonlyArray<OutgoingPush>>;
  pushDone(id: string, state: MailState): Promise<void>;
  getVapid(): Promise<VapidKeys | null>;
  /** Guarda las claves si aún no hay y devuelve las que valen. */
  initVapid(keys: VapidKeys): Promise<VapidKeys>;
}

/** Quien quiere que le avisen a esa hora, y cuántas propuestas le han sonado desde un momento dado. */
export type Seeker = Readonly<{ member: Member; heard: number; /** Ha marcado ese día en «Quiero jugar», no solo en «Avísame». */ wished: boolean }>;

/** Lo que una persona guarda sobre otras, y lo que busca. Nada de esto lo ve la otra persona. */
export interface SocialStore {
  getAvailability(memberId: string): Promise<Availability>;
  setAvailability(memberId: string, value: Availability): Promise<void>;
  /** Lo marcado en «Quiero jugar» desde ese día, por orden. */
  wishes(memberId: string, from: Day): Promise<ReadonlyArray<Wish>>;
  /** Sustituye lo marcado. De lo que sigue igual se recuerda si ya se avisó. */
  setWishes(memberId: string, wishes: ReadonlyArray<Wish>): Promise<void>;
  /** Lo marcado desde ese día a lo que aún no se ha avisado de que hay gente. */
  untoldWishes(from: Day): Promise<ReadonlyArray<Wish & Readonly<{ memberId: string }>>>;
  /** Cierto si no se había avisado ya. */
  tellWish(memberId: string, wish: Wish): Promise<boolean>;
  /** Socios aprobados y con nivel que buscan en esa franja, siempre o solo ese día, y no juegan ese día. */
  seekers(slot: SlotKey, day: Day, since: number): Promise<ReadonlyArray<Seeker>>;
  /** A quién se le guarda una plaza ese día, en cualquier partido. */
  heldOn(day: Day): Promise<ReadonlyArray<string>>;
  /** Si ya propuso un partido para ese día desde «Quiero jugar», siga vivo o no. */
  hasProposed(memberId: string, day: Day): Promise<boolean>;

  companions(memberId: string): Promise<ReadonlyArray<string>>;
  addCompanions(memberId: string, ids: ReadonlyArray<string>): Promise<void>;
  removeCompanion(memberId: string, id: string): Promise<void>;
  /** De esas personas, con cuáles ha coincidido en un partido ya empezado. */
  /** Con quién ha jugado, empezando por lo más reciente. */
  partners(memberId: string, limit: number): Promise<ReadonlyArray<string>>;
  playedWith(memberId: string, ids: ReadonlyArray<string>): Promise<ReadonlyArray<string>>;

  mutes(memberId: string): Promise<ReadonlyArray<string>>;
  /** De esas personas, cuáles no quieren invitaciones de `memberId`. */
  mutedBy(memberId: string, ids: ReadonlyArray<string>): Promise<ReadonlyArray<string>>;
  setMute(memberId: string, id: string, on: boolean): Promise<void>;
  invitesSince(memberId: string, since: number): Promise<number>;

  /** Partidos por jugar en los que espera plaza o tiene una invitación que puede ver. */
  hopefulFor(memberId: string): Promise<ReadonlyArray<Match>>;
  /** La repetición viva de un partido. */
  repeatOf(matchId: string): Promise<Match | null>;

  /** Sustituye lo que esa persona había marcado en el partido. */
  reportAbsences(matchId: string, by: string, ids: ReadonlyArray<string>, matchStart: number): Promise<void>;
  absencesBy(memberId: string): Promise<ReadonlyArray<Absence>>;
  /** Solo para administradores. Sin `memberId`, las de todos. */
  absencesOf(since: number, memberId?: string): Promise<ReadonlyArray<Absence>>;
  dismissAbsence(matchId: string, memberId: string): Promise<void>;
}

export type ChatMessage = Readonly<{ id: string; matchId: string; memberId: string; text: string; at: number }>;

/** Mensajes de cada partido. Quien lo llama ya ha comprobado que quien pide juega en él. */
export interface ChatStore {
  /** Los últimos, del más antiguo al más nuevo. */
  messages(matchId: string, limit: number): Promise<ReadonlyArray<ChatMessage>>;
  post(message: Omit<ChatMessage, 'id'>): Promise<void>;
  /** Quién tiene sin leer el aviso de mensajes de ese partido, y desde cuándo. */
  unread(matchId: string): Promise<ReadonlyArray<Readonly<{ memberId: string; since: number }>>>;
  /** Quita ese aviso sin leer, porque otro más nuevo ocupa su lugar. */
  dropUnread(matchId: string, memberIds: ReadonlyArray<string>): Promise<void>;
  markRead(matchId: string, memberId: string): Promise<void>;
}

export type CompetitionChange = Readonly<{
  state: CompetitionState;
  /** Versión que se leyó, o null si es nueva. */
  expected: number | null;
  notices: ReadonlyArray<NoticeDraft>;
}>;

/** Torneos y liga. Los partidos de sus cruces son partidos normales y se guardan aparte. */
export interface CompetitionStore {
  get(id: string): Promise<CompetitionState | null>;
  /** De la más reciente a la más antigua. */
  list(statuses: ReadonlyArray<CompetitionStatus>, limit: number): Promise<ReadonlyArray<CompetitionState>>;
  /** Competiciones con algún plazo vencido. */
  listDue(now: number, limit: number): Promise<ReadonlyArray<string>>;
  /** Partidos que no cuadran con su cruce. Los que nadie espera, solo si se crearon antes de `before`. */
  drifted(before: number): Promise<ReadonlyArray<Match>>;
  matches(ids: ReadonlyArray<string>): Promise<ReadonlyArray<Match>>;
  /** Guarda la competición con sus avisos. Falso si otro cambio se adelantó. */
  save(change: CompetitionChange): Promise<boolean>;
}

/** Preguntas a quien ha borrado su cuenta. Su correo solo se guarda hasta que sale; se envía con `claimMail`, como los avisos. */
export interface FarewellStore {
  add(email: string): Promise<void>;
  /** Si ese enlace aún se puede contestar. */
  isOpen(id: string): Promise<boolean>;
  /** Guarda la respuesta y gasta el enlace. Falso si ya no valía. */
  answer(id: string, answer: LeaveAnswer): Promise<boolean>;
  /** De la más nueva a la más antigua. */
  reasons(): Promise<ReadonlyArray<LeaveAnswer>>;
}

export interface Store extends PushStore {
  readonly farewells: FarewellStore;
  readonly social: SocialStore;
  readonly chat: ChatStore;
  readonly competitions: CompetitionStore;
  getMember(id: string): Promise<Member | null>;
  getMembers(ids: ReadonlyArray<string>): Promise<ReadonlyArray<Member>>;
  membersByEmail(emails: ReadonlyArray<string>): Promise<ReadonlyArray<Member>>;
  membersByStatus(status: MemberStatus): Promise<ReadonlyArray<Member>>;
  /** Socios aprobados con un cargo nombrado desde la app. */
  membersWithRole(): Promise<ReadonlyArray<Member>>;
  searchMembers(text: string): Promise<ReadonlyArray<Member>>;
  /** Quien tiene ese número exacto, por orden de solicitud. */
  membersWithNumber(number: string): Promise<ReadonlyArray<Member>>;
  numbersInUse(numbers: ReadonlyArray<string>): Promise<Readonly<Record<string, number>>>;
  insertMember(member: Member): Promise<boolean>;
  /** Cambia un socio solo si sigue en uno de los estados indicados y, si se pide, con ese cargo. */
  updateMember(id: string, from: ReadonlyArray<MemberStatus>, patch: MemberPatch, role?: MemberRole): Promise<boolean>;
  /** Guarda el nivel inicial solo si aún no tiene partidos que cuenten ni se lo ha ajustado un administrador. */
  setInitialElo(id: string, elo: number): Promise<boolean>;
  /** Cambia el nivel de un socio aprobado y lo anota. Falso si ya no era `before`. */
  adjustElo(change: LevelAdjustment): Promise<boolean>;
  /** Borra sus datos y su acceso, también de las copias de seguridad. */
  forget(id: string): Promise<void>;

  getMatch(id: string): Promise<Match | null>;
  getMatchByCode(code: string): Promise<Match | null>;
  /** Partidos programados de esos días que esa persona puede ver en la lista. */
  listScheduled(from: Day, to: Day, viewerId: string): Promise<ReadonlyArray<Match>>;
  listForMember(memberId: string): Promise<ReadonlyArray<Match>>;
  listInReview(): Promise<ReadonlyArray<Match>>;
  listDue(now: number, limit: number): Promise<ReadonlyArray<Match>>;
  courtsTaken(day: Day): Promise<Readonly<Record<Clock, ReadonlyArray<number>>>>;
  commit(change: Commit): Promise<CommitResult>;
  /** Números agregados del club para el Resumen de Administración (solo lectura). */
  clubStats(now: number): Promise<ClubStats>;
  /** Partidos creados o jugados desde ese día, y socios aprobados desde entonces. */
  activity(from: Day): Promise<Activity>;

  /** Los últimos cambios de su nivel, también los ajustes. */
  levelsOf(memberId: string, limit: number): Promise<ReadonlyArray<LevelEntry>>;
  levelsIn(matchIds: ReadonlyArray<string>): Promise<ReadonlyArray<MatchLevel>>;

  listNotices(memberId: string, limit: number): Promise<ReadonlyArray<Notice>>;
  countUnread(memberId: string): Promise<number>;
  markRead(memberId: string, id: string | 'todos'): Promise<void>;
  /** `force`, para los avisos de cuenta: van por correo aunque el socio lo tenga apagado o reciba avisos en el móvil. */
  addNotice(draft: NoticeDraft, force: boolean): Promise<void>;
  /** Los coge para enviarlos. Si nadie dice cómo han acabado en un cuarto de hora, vuelven a la cola. */
  claimMail(limit: number): Promise<ReadonlyArray<OutgoingMail>>;
  /** Uno que falla por algo pasajero espera un rato, para no tapar a los demás. */
  mailDone(id: string, state: MailState): Promise<void>;
  /** Devuelve a la cola, sin espera, los que no se han llegado a intentar. */
  releaseMail(ids: ReadonlyArray<string>): Promise<void>;

  logAdmin(entry: AdminLogDraft): Promise<void>;
  /** Lo último que ha hecho el equipo, de lo más nuevo a lo más antiguo. */
  adminLog(limit: number): Promise<ReadonlyArray<AdminLogEntry>>;

  getHours(): Promise<ReadonlyArray<Clock>>;
  setHours(hours: ReadonlyArray<Clock>): Promise<void>;

  savePhoto(memberId: string, webp: Uint8Array): Promise<string>;
  readPhoto(memberId: string): Promise<Uint8Array | null>;
  deletePhoto(memberId: string): Promise<void>;

  /** Anota que la tarea de plazos y avisos ha terminado. */
  recordRun(at: number): Promise<void>;
  health(now: number): Promise<Health>;

  /** Borra lo caducado, copias de seguridad incluidas, y devuelve las cuentas que hay que eliminar. */
  purge(now: number): Promise<ReadonlyArray<string>>;
}

export const DEFAULT_HOURS: ReadonlyArray<Clock> = [
  '09:00', '10:30', '12:00', '13:30', '15:00', '16:30', '18:00', '19:30', '21:00',
];
