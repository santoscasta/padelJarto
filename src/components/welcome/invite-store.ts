/**
 * La invitación con la que alguien llegó antes de tener acceso. Se queda en su dispositivo: al aprobarle, la encuentra
 * en Inicio. Solo la ve la misma cuenta: el dispositivo puede ser de varias personas. El enlace vuelve a comprobar el permiso al abrirse; aquí no se da ninguno.
 */
import { DAY_MS, MAX_DAYS_AHEAD } from '@/lib/domain/time';

const KEY = 'invitacion-pendiente';
const CODE = /^[\w-]{1,40}$/;
/** Ningún partido se crea con más antelación: pasado ese plazo ya se ha jugado. */
const LASTS = (MAX_DAYS_AHEAD + 1) * DAY_MS;

export const isCode = (value: unknown): value is string => typeof value === 'string' && CODE.test(value);

export function keep(storage: Storage, who: string, code: string, now: number): void {
  if (isCode(code)) storage.setItem(KEY, JSON.stringify({ who, code, at: now }));
}
export const forget = (storage: Storage): void => storage.removeItem(KEY);

export function pending(storage: Storage, who: string, now: number): string | null {
  try {
    const { who: owner, code, at } = JSON.parse(storage.getItem(KEY) ?? '{}') as { who?: unknown; code?: unknown; at?: unknown };
    return owner === who && isCode(code) && typeof at === 'number' && now - at < LASTS ? code : null;
  } catch {
    return null;
  }
}
