import type { Metadata } from 'next';
import Link from 'next/link';
import { PushSwitch } from '@/components/push/PushSwitch';
import { AvailabilityHead } from '@/components/availability/AvailabilityHead';
import { Back } from '@/components/ui/Back';
import { Empty } from '@/components/ui/Notice';
import { freshDeps } from '@/lib/queries';
import { pushKeys } from '@/lib/service/push';
import { requireActive } from '@/lib/session';
import { originOf } from '@/lib/view/origin';
import { AvailabilityForm } from './AvailabilityForm';

export const metadata: Metadata = { title: 'Mis alertas' };

export default async function AlertsPage({ searchParams }: PageProps<'/app/avisame'>) {
  const { member: me } = await requireActive();
  const deps = await freshDeps();
  const { de } = await searchParams;
  const back = originOf(de) ?? { href: '/app', name: 'Inicio' };
  const [value, { publicKey }] = await Promise.all([deps.store.social.getAvailability(me.id), pushKeys(deps)]);
  return (
    <div className="mx-auto flex max-w-[640px] flex-col gap-5">
      <Back href={back.href}>{back.name}</Back>
      <AvailabilityHead mode="habitual" from={de} />
      {me.elo === null ? (
        <Empty actions={<Link href="/nivel" className="boton boton-principal">Contestar cinco preguntas</Link>}>Te falta el nivel para poder jugar.</Empty>
      ) : (
        <>
          <section aria-labelledby="que-partidos" className="flex flex-col gap-4">
            <div>
              <h2 id="que-partidos" className="text-seccion">Avísame si sale un partido</h2>
              <p>Marca tus días de siempre. Vale para todas las semanas hasta que lo cambies, y te avisamos cuando salga un partido de tu nivel.</p>
            </div>
            <AvailabilityForm initial={value} />
          </section>
          <section aria-labelledby="donde-suenan" className="mt-3 flex flex-col gap-4 border-t border-linea pt-6">
            <div>
              <h2 id="donde-suenan" className="text-seccion">Dónde suenan los avisos</h2>
              <p>En la campana los tienes siempre. Aquí eliges si suenan también en este dispositivo.</p>
            </div>
            <div className="tarjeta overflow-hidden [&>div]:border-t-0"><PushSwitch memberId={me.id} publicKey={publicKey} className="fila" /></div>
          </section>
        </>
      )}
    </div>
  );
}
