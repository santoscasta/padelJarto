/** Qué puede hacer ahora mismo quien mira la ficha: una sola acción principal, o un texto. */
import { isAnyLevel } from '@/lib/domain/level';
import { awaiting, canBookCourt, canSeal, isFull, isPlayer, kindText, rangeText, responders, resultOpensAt, TEXT_FULL, type Match } from '@/lib/domain/match';
import { inviteFor, TEXT_ALL_FULL, TEXT_CLOSED } from '@/lib/domain/access';
import { heldUntil, seatsFor, waiterOf } from '@/lib/domain/waitlist';
import { bookingOpensAt, capital, clockOf, dayLong, dayOf, MATCH_MINUTES, momentText, plusMinutes } from '@/lib/domain/time';
import { answerBy } from './deadline';
import { placeOf } from './standing';

export type NextStep =
  | Readonly<{ do: 'unirse' | 'compartir' | 'reservar-pista' | 'apuntar-pista' | 'cambiar-hora' | 'resultado'; text?: string }>
  /** `accept` es falso si solo puede decir que no: las parejas han cambiado y no es un rival de verdad. */
  | Readonly<{ do: 'confirmar' | 'responder'; text: string; accept: boolean }>
  /** Plaza guardada para quien mira, invitación, o la lista de espera. */
  | Readonly<{ do: 'turno' | 'esperar' | 'en-espera'; text: string }>
  /** `block`: por qué no puede aceptar, aunque sí contestar. */
  | Readonly<{ do: 'invitado'; text: string; block: string | null }>
  | Readonly<{ do: 'bloqueado' | 'nada'; text: string }>;

/** Por qué no puede unirse o esperar quien mira, y cómo se llama quien le invita. */
export type Gate = Readonly<{ join: string | null; wait?: string | null; inviter?: string | null }>;

const say = (text: string): NextStep => ({ do: 'nada', text });

const TEXT_WAIT = 'Está completo. Si alguien se cae, te avisamos por orden.';
/** Con el partido lleno, lo útil es por qué no se puede ni esperar. */
const whyFull = (wait: string): string => (wait === TEXT_CLOSED || wait === TEXT_FULL ? 'El partido está completo.' : wait);

/** Perdió su turno pero la plaza sigue ahí: sin decirlo, parecería que nada ha cambiado. */
function lateText(m: Match, me: string, now: number): string | null {
  const late = m.missed.findLast((x) => x.memberId === me);
  if (!late) return null;
  return `Tu turno terminó ${dayOf(late.until) === dayOf(now) ? `a las ${clockOf(late.until)}` : `el ${momentText(late.until)}`}`;
}

function outside(m: Match, me: string, now: number, { join, wait = join, inviter }: Gate): NextStep {
  const waiter = waiterOf(m, me);
  if (waiter?.until && join === null) return { do: 'turno', text: `${answerBy(waiter.until, now)}.` };
  // En un mixto puede no quedar plaza de las suyas: entonces lo útil es la lista de espera.
  const canOnlyWait = join !== null && wait === null;
  if (inviter && !canOnlyWait && inviteFor(m, me)?.answer === null && seatsFor(m, me) > 0) {
    return { do: 'invitado', text: `${inviter} te invita a este partido.`, block: join };
  }
  const late = lateText(m, me, now);
  if (join === null) return { do: 'unirse', ...(late && { text: `${late}, pero queda una plaza. Entra quien llegue antes.` }) };
  if (waiter) return { do: 'en-espera', text: `Posición ${placeOf(m, me)} en la lista de espera. Si te toca una plaza, te avisamos.` };
  if (wait === null && isFull(m) && late) return { do: 'esperar', text: `${late} y el partido ya está completo. Puedes volver a la lista de espera.` };
  if (wait === null) return { do: 'esperar', text: isFull(m) ? TEXT_WAIT : join };
  return { do: 'bloqueado', text: isFull(m) || wait === TEXT_ALL_FULL ? whyFull(wait) : join };
}

function scheduled(m: Match, me: string, now: number, gate: Gate): NextStep {
  if (!isPlayer(m, me)) return outside(m, me, now, gate);
  if (m.court.state === 'no_conseguida' && m.organizerId === me) return { do: 'cambiar-hora' };
  if (heldUntil(m) !== null) {
    const held = 4 - m.players.length;
    return say(`Hay plazas guardadas. ${m.players.length === 1 ? 'De momento estás tú' : `Ya sois ${m.players.length}`} y ${held === 1 ? 'falta 1 respuesta' : `faltan ${held} respuestas`}.`);
  }
  if (!isFull(m)) return m.fixture ? say('Esperando a que contesten los demás.') : { do: 'compartir' };
  if (m.court.state === 'reservada') {
    return say('Partido confirmado. Llegad con tiempo: si el titular no aparece en 10 minutos, se anula la pista.');
  }
  if (canBookCourt(m, now)) {
    return { do: m.bookerId === me && m.court.state === 'sin_reservar' ? 'reservar-pista' : 'apuntar-pista' };
  }
  return say(`Grupo completo. La reserva se abre el ${momentText(bookingOpensAt(m.day))}.`);
}

const whyNotSeal = (m: Match, me: string): string => (responders(m).includes(me)
  ? 'Las parejas no coinciden y nadie puede aceptar esta versión. '
  : 'Las parejas han cambiado, así que tiene que responder la otra persona que jugó contra quien lo apuntó. ');

export function nextStepFor(m: Match, me: string, now: number, gate: Gate): NextStep {
  const inside = isPlayer(m, me);
  switch (m.status) {
    case 'programado': return scheduled(m, me, now, gate);
    case 'por_resultado':
      if (now < resultOpensAt(m)) {
        return say(inside ? `Podrás apuntar el resultado a partir de las ${clockOf(resultOpensAt(m))}.` : 'Este partido se está jugando.');
      }
      return inside ? { do: 'resultado' } : say('Este partido ya se ha jugado. Falta apuntar el resultado.');
    case 'propuesto':
    case 'discutido': {
      const wait = awaiting(m);
      if (!inside) return say('El resultado está por confirmar.');
      if (!wait?.ids.includes(me)) return say('Esperando a que la otra pareja responda.');
      const until = `Si nadie responde antes del ${momentText(wait.until)}`;
      const accept = canSeal(m, me);
      const why = accept ? '' : whyNotSeal(m, me);
      return m.status === 'propuesto'
        ? { do: 'confirmar', accept, text: `${why}${until}, se dará por confirmado.` }
        : { do: 'responder', accept, text: `${why}${until}, ${m.friendly ? 'el partido se queda sin resultado' : 'decidirá un administrador'}.` };
    }
    case 'en_revision': return say('No hay acuerdo. Lo está revisando un administrador.');
    case 'cerrado': return say('');
    case 'sin_resultado': return say('Este partido se quedó sin resultado.');
    case 'cancelado': return say(m.reason ? `Partido cancelado. ${m.reason}` : 'Partido cancelado.');
  }
}

/** Partidos en los que alguien espera algo de esta persona. */
export function isMyTurn(m: Match, me: string, now: number): boolean {
  // El tanteo de un amistoso se puede apuntar, pero no se le pide a nadie.
  if (m.status === 'por_resultado') return !m.friendly && now >= resultOpensAt(m);
  if (m.status === 'programado') {
    return m.court.state === 'sin_reservar' && m.bookerId === me && canBookCourt(m, now);
  }
  return responders(m).includes(me);
}

/** El enlace de quien juega deja entrar aunque no se cumplan las condiciones. El de los demás solo lleva a la ficha: va con el identificador. */
export const shareUrl = (m: Match, app: string, isInside: boolean): string =>
  `${app}/p/${isInside ? m.code : m.id}`;

/** Qué decir a quien comparte, si el partido pone condiciones que el enlace se salta. */
export function shareHint(m: Match, isInside: boolean): string | null {
  if (!isInside || m.visibility !== 'abierto') return null;
  if (m.kind === 'femenino' || m.kind === 'masculino') return 'Quien tenga este enlace puede entrar aunque no cumpla las condiciones.';
  return isAnyLevel(m.range) ? null : 'Quien tenga este enlace puede entrar aunque no sea de ese nivel.';
}

const callText = (missing: number, isInside: boolean): string => {
  const who = missing === 1 ? 'una persona' : `${missing} personas`;
  return `🎾 ¡${isInside ? 'Nos falta' : 'Falta'}${missing === 1 ? '' : 'n'} ${who} para jugar en el Náutico!`;
};

/** El mensaje para WhatsApp, con lo que hay ahora mismo. Sin nombres. */
export function shareText(m: Match, link: string, isInside: boolean): string {
  // Las plazas guardadas no se ofrecen: quien abra el enlace no podría entrar en ellas.
  const missing = Math.max(0, seatsFor(m, null));
  const open = m.visibility === 'abierto';
  const details = [
    open && rangeText(m.range), open && m.kind !== 'todos' && kindText[m.kind], m.friendly && 'Amistoso',
    m.court.state === 'reservada' ? 'Pista reservada' : 'Pista por reservar',
  ];
  return [
    missing > 0 ? callText(missing, isInside) : '🎾 Partido de pádel en el Náutico',
    `${capital(dayLong(m.day))} · ${m.time}–${plusMinutes(m.time, MATCH_MINUTES)}`,
    details.filter(Boolean).join(' · '),
    `${missing > 0 ? '¿Te apuntas?' : 'Míralo aquí:'} ${link}`,
  ].join('\n');
}
