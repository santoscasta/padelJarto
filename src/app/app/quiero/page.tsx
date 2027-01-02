import type { Metadata } from 'next';
import Link from 'next/link';
import { AvailabilityHead } from '@/components/availability/AvailabilityHead';
import { Back } from '@/components/ui/Back';
import { Empty } from '@/components/ui/Notice';
import { capital, dateNumber, dayShort, weekdayOf } from '@/lib/domain/time';
import { freshDeps } from '@/lib/queries';
import { wishDays, wishesOf } from '@/lib/service/wishes';
import { requireActive } from '@/lib/session';
import { originOf } from '@/lib/view/origin';
import { Proposals } from './Proposals';
import { WishForm } from './WishForm';

export const metadata: Metadata = { title: 'Buscar compañeros' };

export default async function WishesPage({ searchParams }: PageProps<'/app/quiero'>) {
  const { member: me } = await requireActive();
  const deps = await freshDeps();
  const { de } = await searchParams;
  const back = originOf(de) ?? { href: '/app', name: 'Inicio' };
  const wishes = me.elo === null ? [] : await wishesOf(deps, me.id);
  const days = wishDays(deps.now()).map((day) => ({ day, name: weekdayOf(day), short: `${capital(weekdayOf(day).slice(0, 3))} ${dateNumber(day)}` }));
  return (
    <div className="mx-auto flex max-w-[640px] flex-col gap-5">
      <Back href={back.href}>{back.name}</Back>
      <AvailabilityHead mode="semana" from={de} />
      {me.elo === null ? (
        <Empty actions={<Link href="/nivel" className="boton boton-principal">Contestar cinco preguntas</Link>}>Te falta el nivel para poder jugar.</Empty>
      ) : (
        <>
          <div>
            <p>Marca cuándo puedes jugar <strong className="whitespace-nowrap">del {dayShort(days[0].day)}</strong> al <strong className="whitespace-nowrap">{dayShort(days[days.length - 1].day)}</strong>. Cada día se borra solo cuando pasa.</p>
            <details className="mt-1">
              <summary className="enlace inline-flex min-h-11 cursor-pointer items-center">Qué pasa cuando sois cuatro</summary>
              <ol className="list-decimal space-y-1 pl-5">
                <li>Te avisamos en cuanto haya tres personas más de tu nivel.</li>
                <li>Quien llegue antes elige la hora y propone el partido.</li>
                <li>Guardamos plaza a los otros tres. Nadie juega hasta que acepta.</li>
                <li>La pista se reserva aparte, en el Área de Socios.</li>
              </ol>
            </details>
          </div>
          {wishes.length > 0 && <Proposals wishes={wishes} />}
          <WishForm days={days} initial={wishes.map(({ day, band }) => ({ day, band }))} />
          <p className="text-menor text-tinta-suave">
            Nadie ve lo que marcas. Solo decimos si hay gente para cuatro, sin nombres.
          </p>
        </>
      )}
    </div>
  );
}
