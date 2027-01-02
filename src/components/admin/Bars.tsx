import type { Bar } from '@/lib/view/summary';

function BarRow({ bar }: { bar: Bar }) {
  return (
    <div className="grid grid-cols-[1fr_auto] items-baseline gap-x-3">
      <span className="text-etiqueta text-tinta-suave">{bar.label}</span>
      <span className="cifras text-tinta">{bar.count}</span>
      <div className="col-span-2 mt-1 h-2 overflow-hidden rounded-full bg-brote">
        <div className="h-full rounded-full bg-verde-club" style={{ width: `${Math.round(bar.fraction * 100)}%` }} />
      </div>
    </div>
  );
}

/** Una fila por dato, con su cifra: se lee igual sin ver la barra. */
export function Bars({ title, bars }: { title: string; bars: ReadonlyArray<Bar> }) {
  return (
    <div className="flex flex-col gap-2">
      <h4 className="text-etiqueta font-semibold text-tinta">{title}</h4>
      <div className="flex flex-col gap-3">{bars.map((b) => <BarRow key={b.label} bar={b} />)}</div>
    </div>
  );
}
