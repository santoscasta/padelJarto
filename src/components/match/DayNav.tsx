'use client';
import { useRef, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react';
import { useShowCurrent } from '@/components/ui/useShowCurrent';
import { capital, dateNumber, dayLong, weekdayOf, type Day } from '@/lib/domain/time';
import { cn } from '@/lib/utils/cn';
import { monthSpans } from '@/lib/view/calendar';
import { MARKS, spokenCount, type DayMark } from '@/lib/view/day-state';

export type DayTile = Readonly<{ day: string; count: number; total: number; mark: DayMark | null; href: string }>;

/** `count`: los que se ven con el filtro puesto. Un 0 dice que los hay, pero ninguno encaja. `mark`: qué tiene ese día quien mira. */
export function DayFace({ day, today, count = 0, total = count, mark = null }: { day: string; today: boolean; count?: number; total?: number; mark?: DayMark | null }) {
  return (
    <>
      <span className="dia-semana">{today ? 'Hoy' : capital(weekdayOf(day).slice(0, 3))}</span>
      <span className="dia-numero cifras">{dateNumber(day)}</span>
      {total > 0 && <span className={cn('dia-cuenta cifras', count === 0 && 'dia-ajena')}>{count}<span className="dia-palabra"> {count === 1 ? 'partido' : 'partidos'}</span></span>}
      {mark && <span className="dia-marca">{MARKS[mark].shown}</span>}
    </>
  );
}

/** Tira de días con el nombre de cada mes encima. Dentro van enlaces u opciones con la clase `dia`. */
export function Calendar({ days, selected, children }: { days: ReadonlyArray<Day>; selected: string; children: ReactNode }) {
  const strip = useRef<HTMLDivElement>(null);
  useShowCurrent(strip, selected);
  return (
    <div ref={strip} className="calendario" style={{ '--dias': days.length } as CSSProperties}>
      {monthSpans(days).map((m) => (
        <span key={m.key} aria-hidden="true" className="calendario-mes" style={{ gridColumn: `${m.from} / span ${m.length}` }}>{m.name}</span>
      ))}
      {children}
    </div>
  );
}

export const dayClass = (today: boolean, brief = false) => cn('dia', today && 'dia-hoy', brief && 'dia-breve');

type Step = Readonly<{ href: string; name: string }> | null;
/** El día de antes y el de después, para quien no desliza la tira. En el primero y el último, el botón se queda sin función. */
export function DaySteps({ before, after }: { before: Step; after: Step }) {
  const one = (to: Step, label: string, Icon: LucideIcon) => (to
    ? <Link href={to.href} scroll={false} className="paso-dia" aria-label={`${label}, ${to.name}`}><Icon aria-hidden="true" size={22} /></Link>
    : <span className="paso-dia" role="link" aria-disabled="true" aria-label={label}><Icon aria-hidden="true" size={22} /></span>);
  return <div className="flex flex-none gap-2">{one(before, 'Día anterior', ChevronLeft)}{one(after, 'Día siguiente', ChevronRight)}</div>;
}

/** Los días de Inicio. Se recorre también con las flechas. */
export function DayNav({ days, selected }: { days: ReadonlyArray<DayTile>; selected: string }) {
  const nav = useRef<HTMLElement>(null);

  const move = (e: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    const links = [...(nav.current?.querySelectorAll('a') ?? [])];
    const target = links[links.indexOf(document.activeElement as HTMLAnchorElement) + step];
    if (!target) return;
    e.preventDefault();
    target.focus();
  };

  return (
    <nav ref={nav} aria-label="Días" onKeyDown={move}>
      <Calendar days={days.map((d) => d.day)} selected={selected}>
        {days.map(({ day, count, total, mark, href }, i) => (
          <Link
            key={day} href={href} scroll={false} aria-current={day === selected ? 'date' : undefined}
            aria-label={[i === 0 && 'Hoy', dayLong(day), spokenCount(count, total), mark && MARKS[mark].spoken].filter(Boolean).join(', ')} className={dayClass(i === 0)}
          >
            <DayFace day={day} today={i === 0} count={count} total={total} mark={mark} />
          </Link>
        ))}
      </Calendar>
    </nav>
  );
}
