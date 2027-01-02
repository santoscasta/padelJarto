'use client';
import { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { saveAvailability } from '@/app/actions/social';
import { ErrorText } from '@/components/ui/Notice';
import { UnsavedGuard } from '@/components/ui/UnsavedGuard';
import { useAct } from '@/components/ui/useAct';
import { BANDS, slotsSummary, type Availability, type SlotKey } from '@/lib/domain/availability';
import { cn } from '@/lib/utils/cn';
import { capital, WEEKDAYS_FROM_MONDAY } from '@/lib/domain/time';

/** Semana tipo: siete días por tres franjas. */
export function AvailabilityForm({ initial }: { initial: Availability }) {
  const [on, setOn] = useState(initial.on);
  const [slots, setSlots] = useState<ReadonlyArray<SlotKey>>(initial.slots);
  const [saved, setSaved] = useState(initial);
  const { run, pending, error } = useAct();
  const dirty = on !== saved.on || [...slots].sort().join() !== [...saved.slots].sort().join();
  const touched = useRef<HTMLInputElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  // Al aparecer, la barra de guardar no puede tapar la casilla que se acaba de tocar.
  useEffect(() => {
    if (!dirty || !touched.current || !bar.current) return;
    const covered = touched.current.getBoundingClientRect().bottom > bar.current.getBoundingClientRect().top;
    if (covered) touched.current.scrollIntoView({ block: 'nearest' });
  }, [dirty]);
  const toggle = (slot: SlotKey, box: HTMLInputElement) => {
    touched.current = box;
    const marked = slots.includes(slot);
    setSlots(marked ? slots.filter((s) => s !== slot) : [...slots, slot]);
    // Marcar una franja solo tiene sentido con las propuestas encendidas.
    if (!marked) setOn(true);
  };
  return (
    <form className="disponibilidad flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); run(() => saveAvailability(on, slots), () => setSaved({ on, slots })); }}>
      <button type="button" role="switch" aria-checked={on} onClick={() => setOn(!on)} className="tarjeta flex min-h-14 items-center justify-between gap-3 px-4 py-3 text-left font-semibold">
        <span>Proponerme partidos de mi nivel<span className="block text-menor font-normal text-tinta-suave">{on ? 'Apágalo para pausar. Guardamos tus franjas 90 días.' : 'En pausa'}</span></span><span className="interruptor" aria-hidden="true" />
      </button>
      <div className="semana">
        <div className="semana-cabecera" aria-hidden="true">
          <span />{BANDS.map((b) => <span key={b.id}><strong className="block text-menor">{capital(b.name)}</strong>{b.hint}</span>)}
        </div>
        {WEEKDAYS_FROM_MONDAY.map((name, d) => (
          <div key={name} role="group" aria-label={capital(name)} className="semana-dia">
            <span className="semana-nombre" aria-hidden="true"><span className="lg:hidden">{capital(name.slice(0, 3))}</span><span className="hidden lg:inline">{capital(name)}</span></span>
            {BANDS.map((b) => {
              const slot: SlotKey = `${d}-${b.id}`;
              return (
                <label key={b.id} className="casilla">
                  <input type="checkbox" checked={slots.includes(slot)} onChange={(e) => toggle(slot, e.currentTarget)} aria-label={`${capital(name)}, ${b.name}, ${b.hint}`} />
                  <Check aria-hidden="true" size={24} strokeWidth={3} className="casilla-marca" />
                </label>
              );
            })}
          </div>
        ))}
      </div>
      <p role="status"><strong className="block">{dirty && 'Sin guardar · '}{!on ? 'No te proponemos partidos' : slots.length > 0 ? 'Te propondremos partidos' : 'Elige cuándo puedes jugar'}</strong>{slotsSummary(slots)}</p>
      <UnsavedGuard dirty={dirty && !pending} />
      <div ref={bar} className={cn('flex flex-col gap-3', dirty && 'guardar-fijo')}>
        <ErrorText>{error}</ErrorText>
        <button className="boton boton-principal" disabled={pending || !dirty}>{pending ? 'Guardando…' : dirty ? 'Guardar cambios' : 'Guardar disponibilidad'}</button>
      </div>
    </form>
  );
}
