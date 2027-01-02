import Link from 'next/link';
import { withOrigin } from '@/lib/view/origin';

const MODES = [
  { id: 'semana', href: '/app/quiero', title: 'Esta semana', text: 'Buscar compañeros' },
  { id: 'habitual', href: '/app/avisame', title: 'Habitual', text: 'Mis alertas' },
] as const;

/** Título y cambio entre los dos modos. Cada uno guarda lo suyo: cambiar uno no toca el otro. */
export function AvailabilityHead({ mode, from }: { mode: (typeof MODES)[number]['id']; from: unknown }) {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-pagina">Mi disponibilidad</h1>
      <nav aria-label="Modos de disponibilidad" className="segmentos flex-nowrap">
        {MODES.map((m) => (
          <Link key={m.id} href={typeof from === 'string' ? withOrigin(m.href, from) : m.href} aria-current={m.id === mode ? 'page' : undefined} className="segmento basis-0 flex-col">
            <span>{m.title}</span><span className="font-normal">{m.text}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
