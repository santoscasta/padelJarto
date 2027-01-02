/** «Avísame si sale un partido»: siete días por tres franjas, según la hora de inicio. */
import { capital, dayShort, WEEKDAYS_FROM_MONDAY, weekdayOf, type Clock, type Day } from './time';

export const BANDS = [
  { id: 'manana', name: 'mañana', from: '00:00', hint: 'antes de las 14:00' },
  { id: 'tarde', name: 'tarde', from: '14:00', hint: 'de 14:00 a 17:59' },
  { id: 'noche', name: 'noche', from: '18:00', hint: 'desde las 18:00' },
] as const;
export type SlotKey = `${number}-${(typeof BANDS)[number]['id']}`;
export type BandId = (typeof BANDS)[number]['id'];
export const BAND_IDS: ReadonlyArray<BandId> = BANDS.map((b) => b.id);
export const bandName = (id: BandId): string => BANDS.find((b) => b.id === id)?.name ?? '';
/** «Quiero jugar»: una franja de un día concreto. */
export type Wish = Readonly<{ day: Day; band: BandId }>;
export type Availability = Readonly<{ on: boolean; slots: ReadonlyArray<SlotKey> }>;

export const ALL_SLOTS: ReadonlyArray<SlotKey> = WEEKDAYS_FROM_MONDAY.flatMap((_, d) => BANDS.map((b): SlotKey => `${d}-${b.id}`));
export const isSlot = (value: string): value is SlotKey => (ALL_SLOTS as ReadonlyArray<string>).includes(value);

export const bandOf = (time: Clock): BandId => (BANDS.findLast((b) => time >= b.from) ?? BANDS[0]).id;
export const slotIn = ({ day, band }: Wish): SlotKey => `${WEEKDAYS_FROM_MONDAY.indexOf(weekdayOf(day))}-${band}`;
export const slotOf = (day: Day, time: Clock): SlotKey => slotIn({ day, band: bandOf(time) });

function slotName(slot: SlotKey): string {
  const [day, band] = slot.split('-');
  return `${WEEKDAYS_FROM_MONDAY[Number(day)]} ${BANDS.find((b) => b.id === band)?.name}`;
}
const MAX_NAMED = 2;
/** «Te avisamos: martes noche, sábado mañana». */
export function availabilityText({ on, slots }: Availability): string {
  if (!on || slots.length === 0) return 'Avísame si sale un partido';
  if (slots.length > MAX_NAMED) return `Te avisamos en ${slots.length} franjas`;
  return `Te avisamos: ${ALL_SLOTS.filter((s) => slots.includes(s)).map(slotName).join(', ')}`;
}

/** Lo marcado esta semana: «Lunes 4 y martes 5 por la noche.» */
export function wishesSummary(wishes: ReadonlyArray<Wish>): string {
  if (wishes.length === 0) return 'No has marcado ninguna franja.';
  return BANDS.flatMap((b) => {
    const days = wishes.filter((w) => w.band === b.id).map((w) => w.day).toSorted().map(dayShort);
    return days.length === 0 ? [] : [`${capital(LIST.format(days))} por la ${b.name}.`];
  }).join(' ');
}

const DAYS_IN_WEEK = 7;
const LIST = new Intl.ListFormat('es', { type: 'conjunction' });
/** Lo marcado, en frases: «Martes y jueves por la noche. Sábado por la mañana.» */
export function slotsSummary(slots: ReadonlyArray<SlotKey>): string {
  if (slots.length === 0) return 'No has marcado ninguna franja.';
  if (slots.length === ALL_SLOTS.length) return 'Cualquier día, a cualquier hora.';
  return BANDS.flatMap((b) => {
    const days = WEEKDAYS_FROM_MONDAY.filter((_, d) => slots.includes(`${d}-${b.id}`));
    if (days.length === 0) return [];
    const names = days.length === DAYS_IN_WEEK ? 'todos los días' : LIST.format(days);
    return [`${capital(names)} por la ${b.name}.`];
  }).join(' ');
}
