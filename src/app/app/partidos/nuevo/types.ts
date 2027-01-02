import type { MatchKind } from '@/lib/domain/match';

export type DayChoice = Readonly<{
  day: string;
  busy: boolean;
  hours: ReadonlyArray<Readonly<{ time: string; courts: ReadonlyArray<number> }>>;
  /** Listas de espera que se dejan al crear ese día. */
  leaves: string | null;
  /** Frase que dice cuándo se abre la reserva, o null si ya está abierta. */
  opens: string | null;
}>;
/** `kinds`: en qué tipos de partido encaja. El género no sale del servidor. */
export type Companion = Readonly<{ id: string; name: string; hint?: string; elo: number | null; kinds: ReadonlyArray<MatchKind> }>;
export type Repeat = Readonly<{ id: string; friendly: boolean; time: string; kind: MatchKind; missing: number }>;
