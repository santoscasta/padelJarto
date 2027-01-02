'use client';
import { useState } from 'react';
import { Check } from 'lucide-react';
import { saveWishes } from '@/app/actions/social';
import { ErrorText } from '@/components/ui/Notice';
import { UnsavedGuard } from '@/components/ui/UnsavedGuard';
import { useAct } from '@/components/ui/useAct';
import { BANDS, wishesSummary, type Wish } from '@/lib/domain/availability';
import { capital } from '@/lib/domain/time';
import { cn } from '@/lib/utils/cn';

type DayRow = Readonly<{ day: string; name: string; short: string }>;
const same = (a: Wish) => (b: Wish): boolean => a.day === b.day && a.band === b.band;

/** Los próximos siete días por franjas. */
export function WishForm({ days, initial }: { days: ReadonlyArray<DayRow>; initial: ReadonlyArray<Wish> }) {
  const [marked, setMarked] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const { run, pending, error } = useAct();
  const dirty = marked.length !== saved.length || marked.some((w) => !saved.some(same(w)));
  const toggle = (wish: Wish) => setMarked(marked.some(same(wish)) ? marked.filter((w) => !same(wish)(w)) : [...marked, wish]);
  return (
    <form className="disponibilidad flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); run(() => saveWishes(marked), () => setSaved(marked)); }}>
      <div className="semana">
        <div className="semana-cabecera" aria-hidden="true">
          <span />{BANDS.map((b) => <span key={b.id}><strong className="block text-menor">{capital(b.name)}</strong>{b.hint}</span>)}
        </div>
        {days.map(({ day, name, short }) => (
          <div key={day} role="group" aria-label={capital(short)} className="semana-dia">
            <span className="semana-nombre whitespace-nowrap text-menor" aria-hidden="true">{short}</span>
            {BANDS.map((b) => (
              <label key={b.id} className="casilla">
                <input type="checkbox" checked={marked.some(same({ day, band: b.id }))} onChange={() => toggle({ day, band: b.id })} aria-label={`${capital(name)}, ${b.name}, ${b.hint}`} />
                <Check aria-hidden="true" size={24} strokeWidth={3} className="casilla-marca" />
              </label>
            ))}
          </div>
        ))}
      </div>
      <p role="status"><strong className="block">{dirty ? 'Sin guardar' : saved.length > 0 ? 'Guardado' : 'Elige cuándo puedes jugar'}</strong>{wishesSummary(marked)}</p>
      <UnsavedGuard dirty={dirty && !pending} />
      <div className={cn('flex flex-col gap-3', dirty && 'guardar-fijo')}>
        <ErrorText>{error}</ErrorText>
        <button className="boton boton-principal" disabled={pending || !dirty}>{pending ? 'Guardando…' : 'Guardar mis días'}</button>
      </div>
    </form>
  );
}
