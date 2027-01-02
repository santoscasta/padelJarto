import type { Metadata } from 'next';
import Link from 'next/link';
import { Back } from '@/components/ui/Back';
import { Empty } from '@/components/ui/Notice';
import { FINISHED_SHOWN, peopleOf, running } from '@/lib/competitions/load';
import { cardOf, sectionOf, type Card, type Section } from '@/lib/competitions/summary';
import { freshDeps } from '@/lib/queries';
import { can } from '@/lib/domain/roles';
import { requireActive } from '@/lib/session';

export const metadata: Metadata = { title: 'Torneos y liga' };

const SECTIONS: ReadonlyArray<readonly [Section, string]> = [
  ['abierta', 'Inscripción abierta'], ['en_juego', 'En juego'], ['terminada', 'Terminadas'],
];

function Row({ card: c }: { card: Card }) {
  return (
    <li className="tarjeta relative flex flex-col gap-1 p-4 hover:bg-cielo-suave">
      <h3 className="text-seccion"><Link href={`/app/competiciones/${c.id}`} className="after:absolute after:inset-0 after:rounded-tarjeta">{c.name}</Link></h3>
      <p className="[overflow-wrap:anywhere]">{c.line}</p>
      <p className="flex flex-wrap gap-x-3 text-menor text-tinta-suave">
        {c.mine && <strong className="text-cesped">Juegas tú</strong>}<span>{c.format}</span><span>{c.pairs}</span>
      </p>
    </li>
  );
}

export default async function CompetitionsPage() {
  const { member: me, role } = await requireActive('/app/competiciones');
  const deps = await freshDeps();
  const states = [...await running(deps), ...await deps.store.competitions.list(['terminada', 'cancelada'], FINISHED_SHOWN)];
  const people = await peopleOf(deps, states);
  const now = deps.now();
  return (
    <div className="mx-auto flex max-w-[640px] flex-col gap-8">
      <Back href="/app">Inicio</Back>
      <h1 className="text-pagina lg:-mt-5">Torneos y liga</h1>
      {states.length === 0 && <Empty actions={<Link href="/app/quiero" className="boton boton-principal">Buscar compañeros</Link>}>Ahora no hay torneos ni liga. Cuando se abra una inscripción, la verás aquí y en Inicio. Mientras tanto, juega un partido.</Empty>}
      {SECTIONS.map(([key, title]) => {
        const list = states.filter((s) => sectionOf(s, now) === key);
        return list.length > 0 && (
          <section key={key} aria-labelledby={key} className="flex flex-col gap-3">
            <h2 id={key} className="text-seccion">{title}</h2>
            <ul className="flex flex-col gap-3">{list.map((s) => <Row key={s.competition.id} card={cardOf(s, now, people, me.id)} />)}</ul>
          </section>
        );
      })}
      {can(role, 'torneos') && (
        <section aria-labelledby="gestion" className="flex flex-col items-start gap-3 border-t border-linea pt-6">
          <h2 id="gestion" className="text-seccion">Gestión</h2>
          <p className="text-menor text-tinta-suave">Solo lo ven los administradores.</p>
          <Link href="/app/admin?seccion=competiciones" className="boton boton-secundario">Gestionar competiciones</Link>
        </section>
      )}
    </div>
  );
}
