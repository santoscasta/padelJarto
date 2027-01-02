/** El Resumen del club: convierte los números crudos en KPIs, barras y porcentajes listos para pintar. */
import { formatLevel, LEVEL_BANDS, levelBand } from '@/lib/domain/level';
import type { ClubStats } from '@/lib/store/types';

export type Bar = Readonly<{ label: string; count: number; fraction: number }>;
export type Kpi = Readonly<{ label: string; value: string }>;

export type SummaryView = Readonly<{
  kpis: ReadonlyArray<Kpi>;
  socios: Readonly<{ hasData: boolean; estado: ReadonlyArray<Bar>; sexo: ReadonlyArray<Bar>; conFoto: string; correos: string }>;
  nivel: Readonly<{ hasData: boolean; medio: string; bandas: ReadonlyArray<Bar>; medido: string }>;
  actividad: Readonly<{
    hasData: boolean; d30: number; d90: number;
    /** Cancelados con menos de cuatro, sobre ellos más los jugados. */
    sinCuatro: string;
    modalidad: ReadonlyArray<Bar>; amistoso: ReadonlyArray<Bar>; pista: ReadonlyArray<Bar>;
  }>;
}>;

/** Porcentaje entero, o «—» cuando no hay base (nunca NaN). */
const pct = (n: number, total: number): string => (total > 0 ? `${Math.round((100 * n) / total)} %` : '—');

/** Reparte barras de un mismo grupo: cada relleno es su parte sobre el mayor del grupo. */
export const bars = (entries: ReadonlyArray<readonly [string, number]>): ReadonlyArray<Bar> => {
  const max = Math.max(1, ...entries.map(([, count]) => count));
  return entries.map(([label, count]) => ({ label, count, fraction: count / max }));
};

/** Bandas de nivel de menor a mayor (Iniciación → Competición). */
const BAND_ORDER = [...LEVEL_BANDS].reverse();

export function summarize(stats: ClubStats): SummaryView {
  const approved = stats.byStatus.aprobado;
  const mean = stats.elos.length > 0 ? stats.elos.reduce((a, b) => a + b, 0) / stats.elos.length : null;

  const bandCounts = new Map<string, number>(BAND_ORDER.map((b) => [b.name, 0]));
  for (const elo of stats.elos) {
    const name = levelBand(elo).name;
    bandCounts.set(name, (bandCounts.get(name) ?? 0) + 1);
  }

  return {
    kpis: [
      { label: 'Socios activos', value: String(approved) },
      { label: 'Pendientes de revisar', value: String(stats.byStatus.pendiente) },
      { label: 'Partidos (30 días)', value: String(stats.matches30) },
      { label: 'Pista reservada', value: pct(stats.reserved30, stats.matches30) },
    ],
    socios: {
      hasData: approved > 0,
      estado: bars([
        ['Aprobados', stats.byStatus.aprobado],
        ['Pendientes', stats.byStatus.pendiente],
        ['Suspendidos', stats.byStatus.suspendido],
        ['Rechazados', stats.byStatus.rechazado],
        ['De baja', stats.byStatus.borrado],
      ]),
      sexo: bars([
        ['Mujeres', stats.gender.mujer],
        ['Hombres', stats.gender.hombre],
        ['Sin indicar', stats.gender.nd],
      ]),
      conFoto: pct(stats.withPhoto, approved),
      correos: pct(stats.withMail, approved),
    },
    nivel: {
      hasData: stats.elos.length > 0,
      medio: mean === null ? '—' : formatLevel(mean),
      bandas: bars(BAND_ORDER.map((b) => [b.name, bandCounts.get(b.name) ?? 0] as const)),
      medido: pct(stats.measured, approved),
    },
    actividad: {
      hasData: stats.matches90 + stats.short30 > 0,
      d30: stats.matches30,
      d90: stats.matches90,
      sinCuatro: stats.short30 === 0 ? '0' : `${stats.short30} de ${stats.matches30 + stats.short30} (${pct(stats.short30, stats.matches30 + stats.short30)})`,
      modalidad: bars([
        ['Todos', stats.kind30.todos],
        ['Femenino', stats.kind30.femenino],
        ['Masculino', stats.kind30.masculino],
        ['Mixto', stats.kind30.mixto],
      ]),
      amistoso: bars([
        ['Amistosos', stats.amistosos30],
        ['Puntuables', stats.competitivos30],
      ]),
      pista: bars([
        ['Reservada', stats.court30.reservada],
        ['Sin reservar', stats.court30.sin_reservar],
        ['No conseguida', stats.court30.no_conseguida],
      ]),
    },
  };
}
