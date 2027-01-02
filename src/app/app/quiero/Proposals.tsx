'use client';
import { useState } from 'react';
import Link from 'next/link';
import { proposeMatch } from '@/app/actions/social';
import { Choice } from '@/components/ui/Choice';
import { ErrorText } from '@/components/ui/Notice';
import { useAct } from '@/components/ui/useAct';
import { bandName } from '@/lib/domain/availability';
import { capital, dayShort } from '@/lib/domain/time';
import type { WishView } from '@/lib/service/wishes';
import { createHref } from '@/lib/view/create-day';
import { wishText } from '@/lib/view/wish-text';

function Proposal({ wish }: { wish: WishView }) {
  const [time, setTime] = useState<string | null>(null);
  const { run, pending, error } = useAct();
  const chosen = time !== null && wish.hours.includes(time) ? time : null;
  return (
    <form className="mt-3 flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); if (chosen) run(() => proposeMatch(wish.day, chosen)); }}>
      <Choice name={`hora-${wish.day}-${wish.band}`} legend="Elige la hora" columns={3} value={chosen} onChange={setTime} options={wish.hours.map((h) => ({ value: h, label: h }))} />
      <ErrorText>{error}</ErrorText>
      <button className="boton boton-principal" disabled={pending || !chosen}>{pending ? 'Creando…' : 'Proponer el partido'}</button>
    </form>
  );
}

/** Lo que ha marcado: cuánta gente hay y, si ya da para cuatro, a qué hora. */
export function Proposals({ wishes }: { wishes: ReadonlyArray<WishView> }) {
  return (
    <section className="tarjeta overflow-hidden" aria-labelledby="tus-dias">
      <h2 id="tus-dias" className="scroll-mt-28 px-5 pt-4 text-seccion">Tus días</h2>
      <ul>
        {wishes.map((w) => (
          <li key={`${w.day}-${w.band}`} className="border-t border-linea px-5 py-4 first:border-t-0">
            <h3 className="font-semibold">{capital(dayShort(w.day))}, por la {bandName(w.band)}</h3>
            <p>{wishText(w)}</p>
            {w.hours.length > 0 && <Proposal wish={w} />}
            {w.hours.length === 0 && !w.playing && (
              <p className="flex flex-wrap gap-x-5">
                <Link href={`/app?dia=${w.day}`} className="enlace inline-flex min-h-11 items-center">Ver partidos de ese día</Link>
                <Link href={createHref(w.day)} className="enlace inline-flex min-h-11 items-center">Crear uno</Link>
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
