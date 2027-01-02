/** Frases compartidas por varias pantallas. */
import { formatLevel, isProvisional } from '@/lib/domain/level';

const LIST = new Intl.ListFormat('es', { type: 'conjunction' });
/** «Ana P., Luis V. e Inés C.» */
export const joinNames = (names: ReadonlyArray<string>): string => LIST.format(names);

/** La inicial no se separa del nombre; un apellido entero sí puede bajar de línea. */
export const keepInitial = (name: string): string => name.replace(/ (?=\S{1,2}$)/, '\u00a0');

/** Aviso de que unirse o crear ese día saca de las listas de espera. */
export function leavesText(times: ReadonlyArray<string>): string | null {
  if (times.length === 0) return null;
  const list = joinNames(times.toSorted().map((t) => `las ${t}`));
  return `Saldrás de la lista de espera ${times.length === 1 ? 'del partido' : 'de los partidos'} de ${list}.`;
}

export const levelHint = ({ elo, rated }: Readonly<{ elo: number | null; rated: number }>): string | undefined =>
  (elo === null ? undefined : `Nivel ${isProvisional(rated) ? '≈' : ''}${formatLevel(elo)}`);

export const playedHint = (p: Readonly<{ elo: number | null; rated: number }>): string => ['Habéis jugado juntos', levelHint(p)].filter(Boolean).join(' · ');
