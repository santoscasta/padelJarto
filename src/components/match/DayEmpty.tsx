import type { ReactNode } from 'react';
import Link from 'next/link';
import { weekdayOf, type Day } from '@/lib/domain/time';
import type { DayState } from '@/lib/view/day-state';
import { createHref } from '@/lib/view/create-day';
import { CourtSketch } from './CourtSketch';

type Props = {
  state: Exclude<DayState, 'lista'>; day: Day; isToday: boolean; total: number; allHref: string;
  /** Por qué no encaja ninguno, con las razones de verdad. */
  reasons: string;
  later: Readonly<{ text: string; href: string }> | null;
  /** Texto del enlace a «Avísame». */
  alerts: string;
  /** Ese día ya tiene algo por contestar: crear otro deja de ser lo primero. */
  busy?: boolean;
};

/** Un día sin nada que enseñar: qué pasa y qué se puede hacer. */
export function DayEmpty({ state, day, isToday, total, allHref, reasons, later, alerts, busy = false }: Props) {
  const when = isToday ? 'hoy' : `el ${weekdayOf(day)}`;
  const create = (main: boolean) => <Link href={createHref(day)} className={`boton ${main ? 'boton-principal' : 'boton-secundario'}`}>Crear partido para {when}</Link>;
  const seeAll = (text: string, main = false) => <Link href={allHref} scroll={false} className={`boton ${main ? 'boton-principal' : 'boton-secundario'}`}>{text}</Link>;
  const jump = later && <Link href={later.href} scroll={false} className="boton boton-secundario">{later.text}</Link>;
  const content: Record<Props['state'], { title: string; text: string; actions: ReactNode }> = {
    vacio: {
      title: 'No hay partidos abiertos',
      text: `${isToday ? 'Para hoy' : `Para este ${weekdayOf(day)}`} todavía no hay ninguno. Crea uno y encuentra a los jugadores que te faltan.`,
      actions: <>{create(!busy)}{jump}<Link href="/app/avisame" className="enlace inline-flex min-h-12 items-center self-start">{alerts}</Link></>,
    },
    'no-encajan': {
      title: `0 para ti\u00a0· ${total}\u00a0en\u00a0total`,
      text: reasons,
      actions: <>{seeAll(total === 1 ? 'Ver el partido' : `Ver los ${total}`, true)}{create(false)}{jump}</>,
    },
    completos: {
      title: total === 1 ? 'El partido de este día está completo' : 'Los partidos de este día están completos',
      text: 'Apúntate a la lista de espera por si se cae alguien, o crea otro.',
      actions: <>{seeAll('Ver listas de espera', true)}{create(false)}{jump}</>,
    },
  };
  const { title, text, actions } = content[state];
  return (
    <section className="tarjeta aparece p-5 sm:p-6" aria-labelledby="sin-partidos">
      {state !== 'no-encajan' && <CourtSketch className="float-right hidden min-[360px]:block mb-3 ml-4 w-26 sm:mb-0 sm:ml-8 sm:w-52" />}
      <h2 id="sin-partidos" className="cifras text-hora">{title}</h2>
      <p className="mt-1">{text}</p>
      <div className="clear-right mt-4 flex flex-col gap-3 sm:clear-none">
        <div className="flex flex-col gap-3 sm:items-start">{actions}</div>
      </div>
    </section>
  );
}
