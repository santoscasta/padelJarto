import Link from 'next/link';
import { ChevronRight, Plus } from 'lucide-react';
import { capital, dayShort, type Day } from '@/lib/domain/time';
import { nearName } from '@/lib/view/calendar';
import type { MatchView } from '@/lib/view/match-view';
import { joinNames, keepInitial } from '@/lib/view/text';
import { Face } from './Pista';

/** Tu próximo partido: cuándo, con quién y qué falta, en un vistazo. */
export function NextMatch({ match: m, today, todo }: { match: MatchView; today: Day; todo: string | null }) {
  const others = m.seats.filter((s) => !s?.isMe);
  const names = others.flatMap((s) => (s ? [keepInitial(s.name)] : []));
  const state = [m.tag.text, todo ?? m.court?.text].filter(Boolean).join(' · ');
  return (
    <Link href={`/app/partidos/${m.id}`} className="proximo">
      <span className="min-w-fit flex-[1_1_9rem]">
        <span className="block text-menor">Tu próximo partido</span>
        <span className="cifras block text-hora">{nearName(m.day, today) ?? capital(dayShort(m.day))}, <span className="whitespace-nowrap">{m.time}</span></span>
        {names.length > 0 && <span className="block">Con {joinNames(names)}</span>}
        <span className="block text-menor font-semibold">{state}</span>
      </span>
      <span className="ml-auto flex flex-none items-center gap-2" aria-hidden="true">
        <span className="caras">
          {others.map((s, i) => (s ? <Face key={i} face={s} /> : <span key={i} className="plaza-cara hueco"><Plus size={18} strokeWidth={2.5} /></span>))}
        </span>
        <ChevronRight size={20} />
      </span>
    </Link>
  );
}
