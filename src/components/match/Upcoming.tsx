import type { ReactNode } from 'react';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { capital, dayShort } from '@/lib/domain/time';
import type { MatchView } from '@/lib/view/match-view';
import { withOrigin } from '@/lib/view/origin';
import { joinNames, keepInitial } from '@/lib/view/text';
import { CourtLine } from './CourtLine';
import { Face } from './Pista';
import { Tag } from './Tag';

type Props = {
  match: MatchView;
  /** Quién se ocupa de la pista, o en qué puesto de la lista está. */
  note: string | null;
  /** Lo que tiene que hacer con este partido, como botón. */
  children?: ReactNode;
};

/** Un partido por jugar, en pocas líneas: cuándo, con quién, quién falta y cómo va la pista. */
export function Upcoming({ match: m, note, children }: Props) {
  const others = m.seats.filter((s) => !s?.isMe);
  const names = others.flatMap((s) => (s ? [keepInitial(s.name)] : []));
  return (
    <article className="tarjeta relative flex flex-col gap-2 p-4">
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <h3 className="cifras text-hora">
          <Link href={withOrigin(`/app/partidos/${m.id}`, 'mis-partidos')} className="after:absolute after:inset-0 after:rounded-tarjeta focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:outline-offset-2 focus-visible:after:outline-rio">
            {capital(dayShort(m.day))}, <span className="whitespace-nowrap">{m.time}</span>
          </Link>
        </h3>
        <Tag tag={m.tag} className="flex-none" />
      </div>
      <div className="flex items-center justify-between gap-3">
        <p className="min-w-0">{names.length > 0 ? `Con ${joinNames(names)}` : 'Todavía no hay nadie más.'}</p>
        <span className="caras flex-none" aria-hidden="true">
          {others.map((s, i) => (s ? <Face key={i} face={s} /> : <span key={i} className="plaza-cara hueco"><Plus size={18} strokeWidth={2.5} /></span>))}
        </span>
      </div>
      <p className="flex flex-wrap items-center gap-x-3">
        {m.court && <CourtLine court={m.court} />}
        {note && <span>{note}</span>}
      </p>
      {children && <div className="relative z-10 mt-1 flex flex-col">{children}</div>}
    </article>
  );
}
