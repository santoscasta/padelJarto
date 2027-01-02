import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronDown } from 'lucide-react';
import { Tag } from '@/components/match/Tag';
import { Empty } from '@/components/ui/Notice';
import { formatLevelFine } from '@/lib/domain/level';
import { resultOpensAt, teamsFromSeats, type Match } from '@/lib/domain/match';
import type { LevelChange } from '@/lib/domain/rating';
import { scoreText } from '@/lib/domain/score';
import { dayCompact, dayLong } from '@/lib/domain/time';
import { TaskList } from '@/components/match/Tasks';
import { Upcoming } from '@/components/match/Upcoming';
import { MyCompetitions } from '@/components/competition/Placed';
import { Expiry } from '@/components/ui/Expiry';
import { tasksOfMember } from '@/lib/my-tasks';
import { freshDeps, peopleIn } from '@/lib/queries';
import { shortName } from '@/lib/service/deps';
import { requireActive } from '@/lib/session';
import { cn } from '@/lib/utils/cn';
import { outcomeText } from '@/lib/view/played';
import { matchView, type People } from '@/lib/view/match-view';
import { expiryOf, hopesOf, splitTasks } from '@/lib/view/my-tasks';
import { withOrigin } from '@/lib/view/origin';
import { placeOf } from '@/lib/view/standing';
import { courtDuty, statusTag } from '@/lib/view/situation';
import { joinNames } from '@/lib/view/text';

export const metadata: Metadata = { title: 'Mis partidos' };
const PAGE = 20;

function PlayedRow({ match: m, me, people, level }: { match: Match; me: string; people: People; level?: LevelChange }) {
  const result = m.final ?? m.proposal;
  const teams = result?.teams ?? teamsFromSeats(m);
  if (!teams) return null;
  const mineIsB = teams.b.includes(me);
  const [own, rivals] = mineIsB ? [teams.b, teams.a] : [teams.a, teams.b];
  const names = (ids: ReadonlyArray<string>) => ids.filter((id) => id !== me).map((id) => shortName(people.get(id)));
  const outcome = m.status === 'cerrado' && result ? outcomeText(result.sets, mineIsB ? 'b' : 'a') : null;
  const move = level && level.outcome !== 'empata' ? `${formatLevelFine(level.before)} → ${formatLevelFine(level.after)}` : null;
  return (
    <li className="relative grid grid-cols-[3.5rem_minmax(0,1fr)] gap-x-3 gap-y-1 border-t border-linea py-3 first:border-t-0 sm:grid-cols-[3.5rem_minmax(0,1fr)_auto] sm:items-center">
      <span className="cifras">{dayCompact(m.day)}</span>
      <span className="min-w-0">
        <Link href={withOrigin(`/app/partidos/${m.id}`, 'mis-partidos')} className="font-semibold after:absolute after:inset-0 hover:underline">
          <span className="sr-only">{dayLong(m.day)}, {m.time}, </span>Con {joinNames(names(own))}
          <span className="sr-only">, {outcome?.toLowerCase() ?? statusTag(m, me).text.toLowerCase()}</span>
        </Link>
        <span className="block text-menor text-tinta-suave">contra {joinNames(names(rivals))}</span>
      </span>
      {outcome && result ? (
        <span className="col-start-2 flex flex-wrap gap-x-3 sm:col-start-3 sm:block sm:text-right">
          <span className="block font-semibold">{outcome}</span>
          <span className="cifras block">{scoreText(result.sets, mineIsB)}</span>
          {(m.friendly || move) && <span className="cifras block text-menor text-tinta-suave">{m.friendly ? 'Amistoso' : move}</span>}
        </span>
      ) : <Tag tag={statusTag(m, me)} className="col-start-2 justify-self-start sm:col-start-3" />}
    </li>
  );
}

/** Quién se ocupa de la pista mientras no esté reservada, y desde cuándo se puede. */
function dutyText(m: Match, me: string, people: People, now: number): string | null {
  const duty = courtDuty(m, me, shortName(people.get(m.bookerId)), now);
  return duty && [duty.text, duty.opens].filter(Boolean).join('. ');
}

export default async function MyMatchesPage({ searchParams }: PageProps<'/app/mis-partidos'>) {
  const { member: me } = await requireActive();
  const { ver } = await searchParams;
  const limit = Math.min(200, Math.max(PAGE, Number(ver) || PAGE));
  const deps = await freshDeps();
  const { store } = deps;
  const { mine: all, hopeful, tasks, who, now } = await tasksOfMember(deps, me);
  const people = await peopleIn(store, [...all, ...hopeful]);

  const waiting = hopesOf({ mine: all, hopeful, who, now });
  // Un partido por jugar sale siempre entero, aunque además haya algo que hacer con él.
  const isNext = (m: Match) => m.status === 'programado' || (m.status === 'por_resultado' && now < resultOpensAt(m));
  const next = all.filter(isNext);
  const { own, first, rest } = splitTasks(tasks, next[0]?.id ?? null, now);
  const played = all.filter((m) => !isNext(m) && !tasks.some((t) => t.match === m.id)).toReversed();
  const shown = played.slice(0, limit);
  const levels = new Map((await store.levelsIn(shown.map((m) => m.id))).filter((l) => l.memberId === me.id).map((l) => [l.matchId, l]));
  const view = (m: Match) => matchView(m, people, me.id);

  return (
    <div className="mx-auto flex max-w-[640px] flex-col gap-6 lg:max-w-none">
      <Expiry {...expiryOf(tasks, now)} />
      <h1 className="text-pagina">Mis partidos</h1>
      {all.length === 0 && hopeful.length === 0 && tasks.length === 0 && (
        <Empty actions={<>
          <Link href="/app" className="boton boton-principal">Buscar partido</Link>
          <Link href="/app/partidos/nuevo" className="boton boton-secundario">Crear partido</Link>
        </>}>Todavía no tienes partidos. Busca uno de tu nivel o crea el tuyo.</Empty>
      )}
      <div className={cn('grid grid-cols-1 items-start gap-8', first.length > 0 && 'lg:grid-cols-2 lg:gap-10')}>
        {first.length > 0 && (
          <section aria-labelledby="te-toca" className="flex min-w-0 flex-col gap-3">
            <h2 id="te-toca" className="text-seccion">Te toca a ti <span className="text-tinta-suave">· {tasks.length === 1 ? '1 tarea' : `${tasks.length} tareas`}</span></h2>
            <TaskList tasks={first} from="mis-partidos" />
            {rest.length > 0 && (
              <>
              {/* En escritorio caben todas al lado de la agenda. */}
              <div className="hidden lg:block"><TaskList tasks={rest} from="mis-partidos" /></div>
              <details className="plegado lg:hidden">
                <summary className="enlace inline-flex min-h-12 cursor-pointer items-center gap-1">
                  {rest.length === 1 ? 'Ver 1 tarea más' : `Ver ${rest.length} tareas más`}<ChevronDown aria-hidden="true" size={20} />
                </summary>
                <div className="pt-3"><TaskList tasks={rest} from="mis-partidos" /></div>
              </details>
              </>
            )}
            {own && <p className="text-menor text-tinta-suave">La otra está en tu próximo partido.</p>}
          </section>
        )}
        <div className="flex min-w-0 flex-col gap-8">
          {next.length > 0 && (
            <section aria-labelledby="proximos" className="flex flex-col gap-3">
              <h2 id="proximos" className="text-seccion">{next.length === 1 ? 'Tu próximo partido' : 'Tus próximos partidos'}</h2>
              {next.map((m, i) => (
                <Upcoming key={m.id} match={view(m)} note={dutyText(m, me.id, people, now)}>
                  {i === 0 && own && <Link href={withOrigin(own.href, 'mis-partidos')} className="boton boton-principal">{own.text === 'Te toca reservar' ? 'Reservar la pista' : own.text}</Link>}
                </Upcoming>
              ))}
            </section>
          )}
          <MyCompetitions deps={deps} me={me.id} />
          {waiting.length > 0 && (
            <section aria-labelledby="en-espera" className="flex flex-col gap-3">
              <h2 id="en-espera" className="text-seccion">En espera</h2>
              {waiting.map((m) => <Upcoming key={m.id} match={view(m)} note={`Posición ${placeOf(m, me.id)} en la lista`} />)}
            </section>
          )}
        </div>
      </div>
      {shown.length > 0 && (
        <section aria-labelledby="jugados" className="flex flex-col gap-3 lg:max-w-[720px]">
          <h2 id="jugados" className="scroll-mt-24 text-seccion">Jugados</h2>
          <ul className="tarjeta px-4 py-1">
            {shown.map((m) => <PlayedRow key={m.id} match={m} me={me.id} people={people} level={levels.get(m.id)} />)}
          </ul>
          {played.length > limit && <Link href={`?ver=${limit + PAGE}`} scroll={false} className="boton boton-secundario self-start">Ver más</Link>}
        </section>
      )}
    </div>
  );
}
