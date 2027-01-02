/** Cómo va el club, por semanas completas. Quien llama comprueba el permiso `socios`. */
import Link from 'next/link';
import type { Deps } from '@/lib/service/deps';
import { cn } from '@/lib/utils/cn';
import { activityFrom, indicators, NO_DATA, PERIODS, type Indicator, type Weeks } from '@/lib/view/indicators';
import { Bars } from './Bars';

const Row = ({ item }: { item: Indicator }) => (
  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 gap-y-1 border-t border-linea py-3 first:border-t-0">
    <dt className="font-semibold">{item.name}</dt>
    <dd className={cn('cifras text-right', item.value === NO_DATA ? 'text-menor text-tinta-suave' : 'text-seccion')}>{item.value}</dd>
    {(item.detail || item.before) && <dd className="col-span-2 text-menor text-tinta-suave">{[item.detail, item.before && `Antes: ${item.before}`].filter(Boolean).join(' · ')}</dd>}
  </div>
);

export async function Indicators({ deps, weeks }: { deps: Deps; weeks: Weeks }) {
  const now = deps.now();
  const v = indicators(await deps.store.activity(activityFrom(weeks, now)), weeks, now);
  return (
    <div className="flex flex-col gap-5">
      <nav aria-label="Periodo" className="flex flex-wrap gap-3">
        {PERIODS.map((n) => (
          <Link key={n} href={`/app/admin?seccion=indicadores&semanas=${n}`} scroll={false} aria-current={n === weeks ? 'true' : undefined}
            className={cn('boton', n === weeks ? 'boton-principal' : 'boton-secundario')}>{n} semanas</Link>
        ))}
      </nav>
      <p className="text-menor text-tinta-suave">{v.period}, hora de Sevilla. Semanas completas, de lunes a domingo. «Antes» son las {weeks} semanas anteriores.
        {v.partial && ' La app no tiene datos de todo el periodo.'}</p>
      {v.weekly.length > 0 && <section className="tarjeta p-5" aria-label="Partidos por semana"><Bars title="Partidos con resultado confirmado, por semana" bars={v.weekly} /></section>}
      {v.groups.map((g) => (
        <section key={g.title} className="tarjeta p-5" aria-label={g.title}>
          <h3 className="text-seccion">{g.title}</h3>
          <dl className="mt-2">{g.items.map((i) => <Row key={i.name} item={i} />)}</dl>
          <details className="border-t border-linea pt-1">
            <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold text-cesped">Qué cuenta {g.items.length === 1 ? 'esta cifra' : 'cada cifra'}</summary>
            <dl className="flex flex-col gap-3">{g.items.map((i) => <div key={i.name}><dt className="font-semibold">{i.name}</dt><dd className="text-menor">{i.means}</dd></div>)}</dl>
          </details>
        </section>
      ))}
      <p className="text-menor text-tinta-suave">Son recuentos de partidos y altas, sin nombres. No medimos quién abandona la entrada con Google: no hay forma fiable de saberlo sin seguimiento.</p>
    </div>
  );
}
