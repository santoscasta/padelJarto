/** Fechas y horas del club. Todo el dominio trabaja con días «AAAA-MM-DD» y horas «HH:MM» de Madrid. */

export type Day = string;
export type Clock = string;

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY_MS = 24 * HOUR;
export const MATCH_MINUTES = 90;
export const MAX_DAYS_AHEAD = 7;
export const MIN_LEAD_MINUTES = 60;

export const ZONE = 'Europe/Madrid';

const partsFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

function madridParts(ms: number): Record<string, string> {
  return Object.fromEntries(partsFormat.formatToParts(ms).map((p) => [p.type, p.value]));
}

function offsetAt(ms: number): number {
  const p = madridParts(ms);
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  return asUtc - Math.floor(ms / 1000) * 1000;
}

export function dayOf(ms: number): Day {
  const p = madridParts(ms);
  return `${p.year}-${p.month}-${p.day}`;
}

export function clockOf(ms: number): Clock {
  const p = madridParts(ms);
  return `${p.hour}:${p.minute}`;
}

/** Instante UTC de una hora de Madrid. Se ajusta dos veces para acertar en los cambios de hora. */
export function instant(day: Day, clock: Clock): number {
  const [y, m, d] = day.split('-').map(Number);
  const [h, min] = clock.split(':').map(Number);
  const naive = Date.UTC(y, m - 1, d, h, min);
  const guess = naive - offsetAt(naive);
  return naive - offsetAt(guess);
}

export function addDays(day: Day, n: number): Day {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

export function isDay(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && addDays(value, 0) === value;
}

export const startOf = (m: { day: Day; time: Clock }): number => instant(m.day, m.time);

/** La reserva del club se abre a las 00:00 del día anterior. */
/** Cuánto antes de abrirse la reserva se avisa a quien le toca. */
export const BOOKING_REMINDER_MS = 4 * HOUR;
export const bookingOpensAt = (day: Day): number => instant(addDays(day, -1), '00:00');

export function plusMinutes(clock: Clock, minutes: number): Clock {
  const [h, m] = clock.split(':').map(Number);
  const total = (h * 60 + m + minutes) % (24 * 60);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

export const minutesOf = (clock: Clock): number => {
  const [h, m] = clock.split(':').map(Number);
  return h * 60 + m;
};

const WEEKDAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export const WEEKDAYS_FROM_MONDAY: ReadonlyArray<string> = [...WEEKDAYS.slice(1), WEEKDAYS[0]];
const MONTHS = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

function calendar(day: Day): { weekday: string; date: number; month: string } {
  const [y, m, d] = day.split('-').map(Number);
  const weekday = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return { weekday, date: d, month: MONTHS[m - 1] };
}

/** El lunes de la semana de ese día. */
export const mondayOf = (day: Day): Day => addDays(day, -((new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7));
export const capital = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

export const weekdayOf = (day: Day): string => calendar(day).weekday;
export const monthOf = (day: Day): string => calendar(day).month;
export const dateNumber = (day: Day): number => calendar(day).date;

/** «sábado 26» */
export function dayShort(day: Day): string {
  const c = calendar(day);
  return `${c.weekday} ${c.date}`;
}

/** «sábado 26 de diciembre» */
export function dayLong(day: Day): string {
  const c = calendar(day);
  return `${c.weekday} ${c.date} de ${c.month}`;
}

/** «26 dic» */
export function dayCompact(day: Day): string {
  const c = calendar(day);
  return `${c.date} ${c.month.slice(0, 3)}`;
}

/** «lunes 28 a las 21:10» */
export function momentText(ms: number): string {
  return `${dayShort(dayOf(ms))} a las ${clockOf(ms)}`;
}
