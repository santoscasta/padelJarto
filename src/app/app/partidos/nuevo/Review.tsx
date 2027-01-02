import type { ReactNode } from 'react';
import { CourtLine } from '@/components/match/CourtLine';
import { Pista } from '@/components/match/Pista';
import { Banner, ErrorText } from '@/components/ui/Notice';
import { capital, dayLong } from '@/lib/domain/time';
import { courtView, type SeatView } from '@/lib/view/match-view';
import { jumpTo } from './jump';

type Props = {
  /** Null si aún no se ha elegido. */
  day: string | null;
  /** «18:00 - 19:30», o null si falta elegirla. */
  hours: string | null;
  /** Ha intentado publicar sin elegirla. */
  missing: boolean;
  /** Con quién se juega: quién lo ve y nivel. */
  who: ReadonlyArray<string>;
  /** Cuándo se abre la reserva, si aún no se puede. */
  opens: string | null;
  /** Tipo y si cuenta para el nivel. */
  features: string; court: number | null;
  seats: ReadonlyArray<SeatView | null>; mixed: boolean;
  invited: string | null; leftOut: string | null; leaves: string | null; error: string | null;
  disabled: boolean; button: string;
};

type RowProps = {
  to: string; name: string; children: ReactNode;
  /** Controles a los que lleva «Cambiar», por orden. Sin ninguno, no hay nada que cambiar. */
  controls: ReadonlyArray<string>;
};
const Row = ({ to, name, controls, children }: RowProps) => (
  <div className="flex items-start justify-between gap-3 border-t border-linea py-2">
    <div className="min-w-0 py-1.5">{children}</div>
    {controls.length > 0 && (
      <a href={to} onClick={(e) => { if (jumpTo(controls)) e.preventDefault(); }} className="enlace inline-flex min-h-12 flex-none items-center lg:hidden">
        Cambiar<span className="sr-only"> {name}</span>
      </a>
    )}
  </div>
);

/** Lo que se va a publicar, antes de publicarlo. En el móvil cierra el formulario; en escritorio va al lado. */
export function Review(p: Props) {
  return (
    <section className="tarjeta flex min-w-0 [overflow-wrap:anywhere] flex-col gap-4 p-4 sm:p-5 lg:sticky lg:top-24" aria-labelledby="resumen">
      <h2 id="resumen" className="text-hora">Así quedará</h2>
      <Pista seats={p.seats} mixed={p.mixed} />
      <div>
        <Row to="#cuando" name="el día y la hora" controls={p.hours ? ['dia'] : ['hora', 'dia']}>
          <p className="font-semibold">{p.day ? capital(dayLong(p.day)) : 'Elige el día'}</p>
          <p className={p.hours ? 'cifras text-hora' : p.missing ? 'font-semibold text-casco' : 'text-tinta-suave'}>{p.hours ?? (p.missing ? 'Falta la hora' : 'Elige la hora')}</p>
        </Row>
        <Row to="#con-quien" name="con quién juegas" controls={['visibilidad']}>
          {p.who.map((text) => <p key={text}>{text}</p>)}
          <p className="font-semibold">Faltan 3 jugadores</p>
          {p.invited && <p>{p.invited}</p>}
          {p.leftOut && <p className="font-semibold">{p.leftOut}</p>}
        </Row>
        <Row to="#tipo" name="el tipo de partido" controls={['tipo', 'cuenta']}><p>{p.features}</p></Row>
        <Row to="#pista" name="la pista" controls={p.opens || !p.day ? [] : ['pista', 'tiene-pista']}>
          <CourtLine court={courtView(p.court ? 'reservada' : 'sin_reservar', p.court)} />
        </Row>
      </div>
      {!p.court && <Banner tone="aviso">Crear el partido no reserva la pista. Hay que hacerlo en el Área de Socios.{p.opens && ` ${p.opens}`}</Banner>}
      {p.leaves && <p className="font-semibold">{p.leaves}</p>}
      <ErrorText>{p.error}</ErrorText>
      <button className="boton boton-principal" disabled={p.disabled}>{p.button}</button>
    </section>
  );
}
