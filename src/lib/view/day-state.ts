import { inRange } from '@/lib/domain/level';
import { freeSeats, isFull, seatFits, kindFits, type Joiner, type Match } from '@/lib/domain/match';
import { capital } from '@/lib/domain/time';
import { joinNames } from './text';

/** Qué contar de un día en Inicio cuando la lista no basta. */
export type DayState = 'lista' | 'vacio' | 'no-encajan' | 'completos';
/** `canWait`: si puede apuntarse a la lista de espera. */
export type DayMatch = Readonly<{ full: boolean; canWait: boolean }>;

/** `all`: todos los partidos del día que puede ver; `shown`: cuántos quedan con el filtro puesto. */
export function dayState(all: ReadonlyArray<DayMatch>, shown: number): DayState {
  if (shown > 0) return 'lista';
  if (all.length === 0) return 'vacio';
  return all.every((m) => m.full) && all.some((m) => m.canWait) ? 'completos' : 'no-encajan';
}

export const countText = (n: number): string => (n === 0 ? 'Sin partidos' : n === 1 ? '1 partido' : `${n} partidos`);

/** Por qué un partido no es para quien mira. Si hay varias razones, la que no cambia aunque se libere una plaza. */
export type Misfit = 'nivel' | 'tipo' | 'completo' | 'cubierta' | 'guardada';
export function misfitOf(m: Match, me: Joiner): Misfit {
  if (!kindFits(m.kind, me.gender)) return 'tipo';
  if (me.elo !== null && !inRange(me.elo, m.range)) return 'nivel';
  if (isFull(m)) return 'completo';
  return freeSeats(m).some((s) => seatFits(m.kind, s, me.gender)) ? 'guardada' : 'cubierta';
}
const REASON: Readonly<Record<Misfit, readonly [one: string, many: string]>> = {
  nivel: ['es de otro nivel', 'son de otro nivel'],
  tipo: ['no es de tu tipo de partido', 'no son de tu tipo de partido'],
  completo: ['está completo', 'están completos'],
  cubierta: ['es mixto y tus plazas están ocupadas', 'son mixtos y tus plazas están ocupadas'],
  guardada: ['tiene las plazas guardadas', 'tienen las plazas guardadas'],
};
/** «2 son de otro nivel y 1 está completo.» Con uno solo, «Es de otro nivel.» */
export function misfitText(all: ReadonlyArray<Misfit>): string {
  const kinds = (Object.keys(REASON) as ReadonlyArray<Misfit>).filter((k) => all.includes(k));
  const parts = kinds.map((k) => {
    const n = all.filter((x) => x === k).length;
    return `${kinds.length > 1 ? `${n} ` : ''}${REASON[k][n === 1 ? 0 : 1]}`;
  });
  return `${capital(joinNames(parts))}.`;
}

/** «un partido para ti de 2» */
export function spokenCount(fitting: number, total: number): string {
  if (total === 0) return 'sin partidos';
  if (fitting === 0) return `ninguno para ti de ${total}`;
  const said = fitting === 1 ? 'un partido' : `${fitting} partidos`;
  return fitting === total ? said : `${said} para ti de ${total}`;
}

/** Qué tiene ese día quien mira. Si coincide más de una cosa, la que antes hay que saber. */
export type DayMark = 'plaza' | 'libre' | 'invitan' | 'fecha' | 'juegas' | 'espera';
export const MARKS: Readonly<Record<DayMark, Readonly<{ shown: string; spoken: string }>>> = {
  plaza: { shown: 'Plaza', spoken: 'tienes plaza, responde' },
  libre: { shown: 'Libre', spoken: 'hay una plaza libre' },
  invitan: { shown: 'Invitan', spoken: 'te invitan, responde' },
  fecha: { shown: 'Fecha', spoken: 'te proponen una fecha, sin confirmar' },
  juegas: { shown: 'Juegas', spoken: 'juegas' },
  espera: { shown: 'Espera', spoken: 'estás en lista de espera' },
};
const ORDER: ReadonlyArray<DayMark> = ['plaza', 'libre', 'invitan', 'fecha', 'juegas', 'espera'];
export const firstMark = (marks: ReadonlyArray<DayMark>): DayMark | null => ORDER.find((m) => marks.includes(m)) ?? null;
