'use client';
import { takeCharge } from '@/app/actions/matches';
import { ErrorText } from '@/components/ui/Notice';
import { useAct } from '@/components/ui/useAct';
import { cn } from '@/lib/utils/cn';
import type { MatchDetail } from './detail';
import type { SheetName } from './MatchSheets';

type Props = { detail: MatchDetail; open: (sheet: SheetName) => void;
  /** Reservar es lo que le toca ahora: el bloque va arriba y con su título. */
  first?: boolean };

/** Los nombres cortos ya acaban en punto («Ana P.»). */
export const stop = (name: string): string => (name.endsWith('.') ? name : `${name}.`);
export const holderText = (d: MatchDetail): string => (d.court.holderIsMe ? 'a tu nombre.' : `a nombre de ${stop(d.court.holder ?? 'su titular')}`);

function Reserved({ detail: d, open }: Props) {
  return (
    <>
      <p><strong>Pista {d.court.number}</strong>, {holderText(d)} El titular deja el carnet al recoger la llave.</p>
      <div className="grid grid-cols-2 gap-3">
        <button className="boton boton-secundario" onClick={() => open('pista')}>Cambiar pista</button>
        <button className="boton boton-baja" onClick={() => open('quitar-pista')}>Quitar pista</button>
      </div>
    </>
  );
}

/** Reservar se hace fuera; apuntar, aquí. Son dos botones distintos para que nadie dé por hecho lo uno con lo otro. */
function Book({ detail: d, open, first, failed }: Props & { failed: boolean }) {
  return (
    <div className="flex flex-col gap-3">
      <button className={`boton ${first && d.step.do !== 'cambiar-hora' ? 'boton-principal' : 'boton-secundario'}`} onClick={() => open('reservar')}>Ir al Área de Socios</button>
      {/* Si ya es el botón principal de la ficha, no se repite. */}
      {(d.duty || d.step.do !== 'apuntar-pista') && <button className="boton boton-secundario" onClick={() => open('pista')}>Ya he reservado · Apuntar pista</button>}
      {!failed && <button className="enlace min-h-12 self-start" onClick={() => open('sin-pista')}>No hay pista</button>}
    </div>
  );
}

/** Si se encarga otra persona, a quien mira no se le pide que reserve: puede relevarla o apuntar la pista si ya la hay. */
function Relieve({ detail: d, open }: Props) {
  const { run, pending, error } = useAct();
  return (
    <div className="flex flex-col gap-3">
      <button className="boton boton-secundario" disabled={pending} onClick={() => run(() => takeCharge(d.view.id))}>{pending ? 'Guardando…' : 'Me encargo yo'}</button>
      {d.canBook && d.duty && <button className="enlace min-h-12 self-start" onClick={() => open('pista')}>Ya hay pista: apuntarla</button>}
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

export function CourtBlock(props: Props) {
  const { detail: d, open, first = false } = props;
  const failed = d.court.state === 'no_conseguida';
  const { duty } = d;
  return (
    <section className={cn('flex flex-col gap-3 p-4', first && duty?.mine && duty.now ? 'rounded-tarjeta bg-oro-suave' : 'tarjeta')} aria-labelledby="titulo-pista">
      <h2 id="titulo-pista" tabIndex={-1} className="text-seccion">{duty ? duty.mine ? duty.text : 'Falta pista' : 'Pista'}</h2>
      {d.court.state === 'reservada' ? <Reserved {...props} /> : (
        <>
          {first && <p className="cifras font-semibold"><span className="inline-block first-letter:uppercase">{d.dayText}</span>, de {d.view.time} a {d.view.end}</p>}
          {duty && !duty.mine && <p>{stop(duty.text)}</p>}
          {duty?.opens && <p>{duty.opens}.</p>}
          {failed && (
            <p>
              <strong>No había pista a las {d.view.time}.</strong>{' '}
              {d.isOrganizer ? 'Cambia la hora o cancela el partido.' : `${d.organizer} puede cambiar la hora o cancelar.`}
            </p>
          )}
          {(!duty || duty.mine) && <p>Pádel Náutico no reserva. Hazlo en el Área de Socios y apunta aquí la pista.</p>}
          {/* Fuera del bloque de reservar: también hace falta cuando ya no se puede reservar. */}
          {d.step.do === 'cambiar-hora' && <button className="boton boton-principal" onClick={() => open('hora')}>Cambiar la hora</button>}
          {d.canBook && (!duty || duty.mine) && <Book {...props} failed={failed} />}
          {!d.isBooker && <Relieve {...props} />}
        </>
      )}
    </section>
  );
}
