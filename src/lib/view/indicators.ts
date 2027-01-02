/** Los indicadores del club. Cada uno dice qué cuenta; sin base suficiente dice que no hay datos, nunca cero. */
import { isFull, type Match } from '@/lib/domain/match';
import { addDays, bookingOpensAt, DAY_MS, dayCompact, dayOf, HOUR, MINUTE, mondayOf, monthOf, type Day } from '@/lib/domain/time';
import type { Activity } from '@/lib/store/types';
import { bars, type Bar } from './summary';

export const PERIODS = [4, 12] as const;
export type Weeks = (typeof PERIODS)[number];
export const weeksFrom = (value: unknown): Weeks => (value === '12' ? 12 : 4);

export const NO_DATA = 'Sin datos suficientes';
/** Con menos casos, un porcentaje engaña. */
const ENOUGH = 5;
/** Desde cuándo se puede crear un partido por coincidencia. Antes no es que hubiera cero: no existía. */
const WISHES_SINCE: Day = '2027-01-01';
const FIRST_DAYS = 7;

export type Indicator = Readonly<{ name: string; value: string; detail: string | null; before: string | null; means: string }>;
export type IndicatorsView = Readonly<{
  period: string;
  /** La app es más nueva que el periodo elegido. */
  partial: boolean;
  weekly: ReadonlyArray<Bar>;
  groups: ReadonlyArray<Readonly<{ title: string; items: ReadonlyArray<Indicator> }>>;
}>;
type Span = Readonly<{ from: Day; to: Day }>;
type Value = Readonly<{ value: string; detail?: string }>;

const inside = (day: Day, { from, to }: Span): boolean => day >= from && day < to;
const spanOf = (weeks: number, now: number, back = 0): Span => {
  const to = addDays(mondayOf(dayOf(now)), -7 * weeks * back);
  return { from: addDays(to, -7 * weeks), to };
};
/** El primer día del mes, `back` meses antes. */
function monthStart(day: Day, back: number): Day {
  const [y, m] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 - back, 1)).toISOString().slice(0, 10);
}
/** Desde qué día hacen falta datos: el periodo, el anterior y los meses completos que se comparan. */
export const activityFrom = (weeks: Weeks, now: number): Day =>
  [spanOf(weeks, now, 1).from, monthStart(dayOf(now), 3)].toSorted()[0];

const isOwn = (m: Match): boolean => m.fixture === null;
const isClosed = (m: Match): boolean => m.status === 'cerrado';
const wasPlayed = (m: Match): boolean => m.status !== 'programado' && m.status !== 'cancelado';
const peopleIn = (matches: ReadonlyArray<Match>): ReadonlySet<string> => new Set(matches.flatMap((m) => m.players.map((p) => p.memberId)));

function share(n: number, total: number): Value {
  const detail = `${n} de ${total}`;
  return total < ENOUGH ? { value: NO_DATA, ...(total > 0 && { detail }) } : { value: `${Math.round((100 * n) / total)} %`, detail };
}
function median(values: ReadonlyArray<number>): number {
  const sorted = values.toSorted((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}
export function durationText(ms: number): string {
  if (ms < HOUR) return `${Math.max(1, Math.round(ms / MINUTE))} min`;
  if (ms < 2 * DAY_MS) return `${Math.round(ms / HOUR)} h`;
  return `${(ms / DAY_MS).toLocaleString('es-ES', { maximumFractionDigits: 1 })} días`;
}

const weeksIn = ({ from, to }: Span): ReadonlyArray<Span> => {
  const count = Math.round((Date.parse(to) - Date.parse(from)) / (7 * DAY_MS));
  return Array.from({ length: count }, (_, i) => ({ from: addDays(from, 7 * i), to: addDays(from, 7 * (i + 1)) }));
};

/** Las semanas en las que la app ya existía: las de antes no son un cero. */
const knownWeeks = (span: Span, first: number | null): ReadonlyArray<Span> =>
  (first === null ? [] : weeksIn(span).filter((w) => w.to > dayOf(first)));

function confirmed({ matches }: Activity, span: Span): Value {
  const due = matches.filter((m) => wasPlayed(m) && inside(m.day, span));
  const closed = due.filter(isClosed).length;
  const open = due.length - closed;
  return { value: String(closed), ...(open > 0 && { detail: `${open} más ${open === 1 ? 'llegó' : 'llegaron'} a su hora sin resultado confirmado` }) };
}
function activeWeekly({ matches, first }: Activity, span: Span): Value {
  const perWeek = knownWeeks(span, first).map((w) => peopleIn(matches.filter((m) => wasPlayed(m) && inside(m.day, w))).size);
  const mean = perWeek.reduce((a, b) => a + b, 0) / perWeek.length;
  return { value: mean.toLocaleString('es-ES', { maximumFractionDigits: 1 }), detail: `${peopleIn(matches.filter((m) => wasPlayed(m) && inside(m.day, span))).size} personas distintas en el periodo` };
}
const createdIn = ({ matches }: Activity, span: Span): ReadonlyArray<Match> => matches.filter((m) => isOwn(m) && inside(dayOf(m.createdAt), span));
const endedIn = ({ matches }: Activity, span: Span): ReadonlyArray<Match> =>
  matches.filter((m) => isOwn(m) && m.status !== 'programado' && inside(m.day, span));

const filled = (a: Activity, span: Span): Value => {
  const ended = endedIn(a, span);
  return share(ended.filter(isFull).length, ended.length);
};
function timeToFill(a: Activity, span: Span): Value {
  const times = endedIn(a, span).filter(isFull).map((m) => Math.max(...m.players.map((p) => p.joinedAt)) - m.createdAt);
  return times.length < ENOUGH ? { value: NO_DATA } : { value: durationText(median(times)), detail: `${times.length} partidos` };
}
function firstWeek({ matches, approved }: Activity, span: Span, now: number): Value {
  // Solo quien ya ha tenido sus siete días.
  const cohort = approved.filter((p) => inside(dayOf(p.at), span) && p.at + FIRST_DAYS * DAY_MS <= now);
  const played = cohort.filter((p) => {
    const from = dayOf(p.at);
    return matches.some((m) => wasPlayed(m) && inside(m.day, { from, to: addDays(from, FIRST_DAYS + 1) }) && m.players.some((x) => x.memberId === p.id));
  });
  return share(played.length, cohort.length);
}
function covered(a: Activity, span: Span): Value {
  const counted = a.matches.filter((m) => isOwn(m) && inside(m.day, span) && m.covered !== undefined);
  return counted.length === 0 ? { value: NO_DATA } : { value: String(counted.reduce((sum, m) => sum + (m.covered ?? 0), 0)), detail: `en ${counted.length} partidos` };
}
function matched(a: Activity, span: Span): Value {
  const created = createdIn(a, span).filter((m) => dayOf(m.createdAt) >= WISHES_SINCE);
  return created.length === 0 ? { value: NO_DATA } : { value: String(created.filter((m) => m.proposedBy !== null).length), detail: `de ${created.length} creados` };
}
/** Quienes jugaron un mes y volvieron al siguiente, ya terminado. */
function repeat({ matches }: Activity, now: number, back: number): Value {
  const [a, b, c] = [back + 2, back + 1, back].map((n) => monthStart(dayOf(now), n));
  const who = (span: Span) => peopleIn(matches.filter((m) => wasPlayed(m) && inside(m.day, span)));
  const [first, next] = [who({ from: a, to: b }), who({ from: b, to: c })];
  return share([...first].filter((id) => next.has(id)).length, first.size);
}
/** Foto de ahora mismo: no tiene periodo. */
function withoutCourt({ matches }: Activity, now: number): Value {
  const waiting = matches.filter((m) => m.status === 'programado' && isFull(m) && m.court.state !== 'reservada');
  const early = waiting.filter((m) => bookingOpensAt(m.day) > now).length;
  return { value: String(waiting.length - early), ...(early > 0 && { detail: `${early} más aún no se ${early === 1 ? 'puede' : 'pueden'} reservar` }) };
}

export function indicators(a: Activity, weeks: Weeks, now: number): IndicatorsView {
  const [span, previous] = [spanOf(weeks, now), spanOf(weeks, now, 1)];
  const since = a.first === null ? null : dayOf(a.first);
  const comparable = since !== null && since <= previous.from;
  const item = (name: string, means: string, of: (s: Span) => Value): Indicator => {
    const { value, detail = null } = since !== null && since < span.to ? of(span) : { value: NO_DATA };
    return { name, value, detail, before: comparable ? of(previous).value : null, means };
  };
  const today = dayOf(now);
  const [lastMonth, monthBefore] = [monthOf(monthStart(today, 1)), monthOf(monthStart(today, 2))];
  const [back, backBefore] = [repeat(a, now, 0), repeat(a, now, 1)];
  const court = withoutCourt(a, now);
  const closed = a.matches.filter(isClosed);
  return {
    period: `Del ${dayCompact(span.from)} al ${dayCompact(addDays(span.to, -1))}`,
    partial: since === null || since > span.from,
    weekly: bars(knownWeeks(span, a.first).map((w) => [`Semana del ${dayCompact(w.from)}`, closed.filter((m) => inside(m.day, w)).length] as const)),
    groups: [
      { title: 'Se juega', items: [
        item('Partidos con resultado confirmado', 'Partidos del periodo cuyo resultado aceptó la otra pareja o cerró un administrador. Incluye torneos y liga. Los de los últimos días pueden estar aún por confirmar.', (s) => confirmed(a, s)),
        item('Socios activos por semana', 'Media de personas distintas que jugaron cada semana. Jugar es estar en un partido que llegó a su hora con cuatro.', (s) => activeWeekly(a, s)),
        item('Partidos creados', 'Por el día en que se crearon, también los cancelados. Sin los cruces de torneo y liga.', (s) => ({ value: String(createdIn(a, s).length) })),
      ] },
      { title: 'Se completa', items: [
        item('Llegan a cuatro', 'De los partidos del periodo ya jugados o cancelados, los que tenían cuatro jugadores al final. Sin cruces.', (s) => filled(a, s)),
        item('Tiempo hasta ser cuatro', 'Mediana entre crear el partido y que entrara la última de las cuatro personas. Si alguien se fue, cuenta quien le sustituyó.', (s) => timeToFill(a, s)),
        item('Plazas cubiertas por la lista de espera', 'Veces que alguien que esperaba entró en un partido. Solo en los partidos creados desde que se cuenta.', (s) => covered(a, s)),
        item('Partidos por coincidencia', 'Creados desde «Buscar compañeros» entre todos los creados desde el 1 de enero de 2027, cuando empezó.', (s) => matched(a, s)),
      ] },
      { title: 'La gente vuelve', items: [
        item('Juegan en su primera semana', 'De los socios aprobados en el periodo que ya llevan siete días, los que jugaron en ellos. Sin las cuentas borradas.', (s) => firstWeek(a, s, now)),
        { name: `Repiten en ${lastMonth}`, value: back.value, detail: back.detail ?? null, before: backBefore.value === NO_DATA ? null : backBefore.value, means: `De quienes jugaron en ${monthBefore}, los que volvieron a jugar en ${lastMonth}. Son meses completos: no cambia con el periodo.` },
      ] },
      { title: 'Ahora mismo', items: [
        { name: 'Completos y sin pista', value: court.value, detail: court.detail ?? null, before: null, means: 'Partidos por jugar con cuatro jugadores, sin pista apuntada y con la reserva ya abierta. La pista la apunta quien reserva: puede estar reservada y no constar.' },
      ] },
    ],
  };
}
