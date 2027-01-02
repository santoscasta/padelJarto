import { capital } from '@/lib/domain/time';
import type { MonthView } from '@/lib/view/month';

/** Solo lo bueno y solo lo que ha pasado: sin comparar con nadie ni premiar jugar más. */
export function MyMonth({ month: v }: { month: MonthView }) {
  return (
    <section className="tarjeta flex flex-col gap-3 p-5" aria-labelledby="mi-mes">
      <h2 id="mi-mes" className="text-seccion">{capital(v.month)}</h2>
      {v.facts.length > 0 ? <ul className="flex flex-col gap-1">{v.facts.map((f) => <li key={f}>{f}</li>)}</ul>
        : <p>Aquí verás lo que vayas haciendo este mes, con los resultados ya confirmados.</p>}
      {v.often.length > 0 && (
        <div>
          <h3 className="font-semibold">Tus parejas más habituales</h3>
          <dl>{v.often.map((o) => <div key={o.name} className="flex justify-between gap-3 py-1"><dt>{o.name}</dt><dd className="cifras">{o.times}</dd></div>)}</dl>
        </div>
      )}
      <p className="text-menor text-tinta-suave">Solo lo ves tú.</p>
    </section>
  );
}
