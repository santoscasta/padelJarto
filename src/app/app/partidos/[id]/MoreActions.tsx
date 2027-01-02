'use client';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { CalendarPlus, ChevronDown, Settings2 } from 'lucide-react';
import { reportAbsences } from '@/app/actions/social';
import { ErrorText } from '@/components/ui/Notice';
import { useAct } from '@/components/ui/useAct';
import { CopyLink, MessagePreview, NativeShare, WhatsappLink } from '@/components/match/Share';
import type { MatchDetail } from './detail';
import type { SheetName } from './MatchSheets';

type Props = { detail: MatchDetail; open: (sheet: SheetName) => void };

/** La raya separa de lo de arriba; en escritorio sobra si encima no hay nada o solo la acción principal, vacía y oculta. */
const BLOCK = 'flex flex-col gap-3 border-t border-linea pt-6 lg:first:border-t-0 lg:first:pt-0 lg:[div:empty+&]:border-t-0 lg:[div:empty+&]:pt-0';

type Link = (text: string, sheet: SheetName, danger?: boolean) => ReactNode;

/** Lo que cambia el partido para todos, plegado y lejos de compartir o unirse. Organizar y administrar van por separado. */
function Manage({ detail: d, link }: { detail: MatchDetail; link: Link }) {
  const free = d.view.seats.some((s) => !s);
  return (
    <details className="plegado tarjeta">
      <summary className="fila">
        <Settings2 aria-hidden="true" size={22} className="flex-none" /><span className="min-w-0 flex-1">Gestionar partido</span><ChevronDown aria-hidden="true" />
      </summary>
      <div className="flex flex-col gap-3 border-t border-linea p-4">
        {d.isOrganizer && (
          <>
            {d.court.state !== 'reservada' && d.step.do !== 'cambiar-hora' && link('Cambiar la hora', 'hora')}
            {d.conditions && link('Cambiar las condiciones', 'condiciones')}
            {d.view.visibility === 'privado' && free && !d.fixture && link('Abrir a todos los socios', 'abrir')}
            {link(d.fixture ? 'Cancelar esta fecha' : 'Cancelar partido', 'cancelar', true)}
          </>
        )}
        {d.isAdmin && (
          <div role="group" aria-labelledby="como-administrador" className={d.isOrganizer ? 'mt-1 flex flex-col gap-3 border-t border-linea pt-4' : 'flex flex-col gap-3'}>
            <h2 id="como-administrador" className="font-semibold">Como administrador</h2>
            <p className="-mt-2 text-menor text-tinta-suave">Te pediremos el motivo y lo leerán los jugadores.</p>
            {link('Quitar jugador', 'admin-quitar', true)}
            {!d.isOrganizer && link('Cancelar partido', 'admin-cancelar', true)}
          </div>
        )}
      </div>
    </details>
  );
}

export function MoreActions({ detail: d, open }: Props) {
  const { run, pending, error } = useAct();
  const reported = (d.absences?.reported.length ?? 0) > 0;
  const link = (text: string, sheet: SheetName, danger = false) => (
    <button className={`boton ${danger ? 'boton-baja' : 'boton-secundario'}`} onClick={() => open(sheet)}>{text}</button>
  );
  return (
    <>
      {d.share && (
        <section aria-labelledby="compartir" className="flex flex-col gap-3">
          <h2 id="compartir" className="text-seccion">Compartir</h2>
          <div className="grid gap-3 min-[360px]:grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))]">
            {d.step.do !== 'compartir' && <WhatsappLink text={d.share.text}>WhatsApp</WhatsappLink>}
            <NativeShare text={d.share.text} />
            <CopyLink url={d.share.url} />
          </div>
          <MessagePreview text={d.share.text} />
          {d.share.hint && <p className="text-menor text-tinta-suave">{d.share.hint}</p>}
        </section>
      )}
      {d.isPlayer && d.editable && (
        <a href={`/app/partidos/${d.view.id}/calendario`} className="boton boton-secundario"><CalendarPlus aria-hidden="true" size={22} />Añadir al calendario</a>
      )}
      {d.canInvite && link('Invitar a compañeros', 'invitar')}
      {(d.repeat || d.savable.length > 0 || d.absences) && (
        <section aria-label="Después del partido" className={BLOCK}>
          {d.repeat && (
            <>
              {d.repeat.done && <p>Ya se ha repetido este partido.</p>}
              <Link href={d.repeat.href} className="boton boton-secundario">{d.repeat.done ? 'Verlo' : 'Repetir partido'}</Link>
            </>
          )}
          {d.savable.length > 0 && link('Guardar compañeros', 'guardar')}
          {d.absences && !reported && link('Alguien no vino', 'ausencias')}
          {d.absences && reported && (
            <p className="flex flex-wrap items-center gap-x-3">
              Has marcado que alguien no vino.
              <button className="enlace min-h-12" disabled={pending} onClick={() => run(() => reportAbsences(d.view.id, []))}>Deshacer</button>
            </p>
          )}
          <ErrorText>{error}</ErrorText>
        </section>
      )}
      {/* En un cruce, para quien propuso la fecha las dos cosas son la misma. */}
      {d.editable && d.isPlayer && !(d.fixture && d.isOrganizer) && <div className={BLOCK}>{link('Darme de baja', 'baja', true)}</div>}
      {d.editable && (d.isOrganizer || d.isAdmin) && <Manage detail={d} link={link} />}
    </>
  );
}
