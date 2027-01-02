/**
 * Cómo está un partido, dicho en piezas que no se mezclan: quién hay, cómo va la pista, a quién le toca y en qué momento
 * está. Todas las pantallas, avisos y resúmenes salen de aquí: un grupo lleno sin pista nunca se da por confirmado.
 */
import { canBookCourt, isFull, isPlayer, type CourtState, type Match, type StatusTag } from '@/lib/domain/match';
import { bookingOpensAt, momentText } from '@/lib/domain/time';
import { heldUntil, waiterOf } from '@/lib/domain/waitlist';

export type Occupancy = Readonly<{ taken: number; missing: number; state: 'faltan' | 'guardadas' | 'completo' }>;
/** `guardadas`: quedan huecos, pero todos esperan la respuesta de alguien. */
export function occupancyOf(m: Match): Occupancy {
  const taken = m.players.length;
  return { taken, missing: 4 - taken, state: isFull(m) ? 'completo' : heldUntil(m) !== null ? 'guardadas' : 'faltan' };
}

/** Cuatro jugadores y una pista apuntada. Una cosa sin la otra no basta. */
export const isConfirmed = (m: Match): boolean => m.status === 'programado' && isFull(m) && m.court.state === 'reservada';

export const missingText = (n: number): string => (n === 1 ? 'Falta 1 jugador' : `Faltan ${n} jugadores`);

const COURT_TEXT: Readonly<Record<CourtState, string>> = { sin_reservar: 'Falta pista', reservada: 'Pista reservada', no_conseguida: 'No hay pista' };
export const courtText = (state: CourtState, number: number | null): string =>
  (state === 'reservada' && number ? `Pista ${number} reservada` : COURT_TEXT[state]);

function upcomingTag(m: Match, viewerId: string): StatusTag {
  const { state, missing } = occupancyOf(m);
  if (state === 'completo') return isConfirmed(m) ? { text: 'Partido confirmado', tone: 'cesped' } : { text: 'Grupo completo', tone: 'cielo' };
  // Mientras la plaza está guardada, solo la ve libre quien tiene el turno.
  if (state === 'guardadas' && !waiterOf(m, viewerId)?.until) return { text: 'Esperando respuesta', tone: 'cielo' };
  if (m.fixture) return { text: missing === 1 ? 'Falta 1 respuesta' : `Faltan ${missing} respuestas`, tone: 'oro' };
  return { text: missingText(missing), tone: 'oro' };
}

/** La etiqueta del partido. Habla de plazas; la pista va siempre aparte, con `courtText`. */
export function statusTag(m: Match, viewerId: string): StatusTag {
  switch (m.status) {
    case 'programado': return upcomingTag(m, viewerId);
    case 'por_resultado': return m.friendly ? { text: 'Jugado', tone: 'niebla' } : { text: 'Falta el resultado', tone: 'cielo' };
    case 'propuesto':
    case 'discutido': return { text: 'Por confirmar', tone: 'cielo' };
    case 'en_revision': return { text: 'En revisión', tone: 'cielo' };
    case 'cerrado': return { text: 'Terminado', tone: 'brote' };
    case 'sin_resultado': return { text: 'Sin resultado', tone: 'niebla' };
    case 'cancelado': return { text: 'Cancelado', tone: 'niebla' };
  }
}

/** `now`: ya se puede reservar. `opens`: si aún no, desde cuándo. */
export type CourtDuty = Readonly<{ mine: boolean; now: boolean; text: string; opens: string | null }>;
export const opensText = (m: Pick<Match, 'day'>, now: number): string | null =>
  (now < bookingOpensAt(m.day) ? `La reserva se abre el ${momentText(bookingOpensAt(m.day))}` : null);

/** A quién le toca reservar mientras falte la pista. Solo se dice a quienes juegan. */
export function courtDuty(m: Match, viewerId: string, booker: string, now: number): CourtDuty | null {
  if (m.status !== 'programado' || m.court.state !== 'sin_reservar' || !isPlayer(m, viewerId)) return null;
  const mine = m.bookerId === viewerId;
  const bookable = canBookCourt(m, now);
  const text = !mine ? `Se encarga ${booker}` : bookable ? 'Te toca reservar' : 'Te encargas de la pista';
  return { mine, now: bookable, text, opens: opensText(m, now) };
}
