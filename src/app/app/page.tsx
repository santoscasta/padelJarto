import type { Metadata } from 'next';
import Link from 'next/link';
import { CompetitionsRow } from '@/components/competition/Placed';
import { DayEmpty } from '@/components/match/DayEmpty';
import { DayNav, DaySteps } from '@/components/match/DayNav';
import { DayTasks, TaskStrip } from '@/components/match/Tasks';
import { MatchCard, type CardAction, type CardNote } from '@/components/match/MatchCard';
import { NextMatch } from '@/components/match/NextMatch';
import { Expiry } from '@/components/ui/Expiry';
import { Banner } from '@/components/ui/Notice';
import { Segments } from '@/components/ui/Segments';
import { waitBlock } from '@/lib/domain/access';
import { availabilityText } from '@/lib/domain/availability';
import { inRange } from '@/lib/domain/level';
import { isFull, isPlayer, kindFits, type Joiner, type Match } from '@/lib/domain/match';
import { addDays, bookingOpensAt, capital, dayLong, dayOf, MAX_DAYS_AHEAD, weekdayOf, type Day } from '@/lib/domain/time';
import { seatsFor, waiterOf } from '@/lib/domain/waitlist';
import { tasksOfMember } from '@/lib/my-tasks';
import { freshDeps, peopleIn } from '@/lib/queries';
import { requireActive } from '@/lib/session';
import { FirstSteps } from '@/components/welcome/FirstSteps';
import { InviteWaiting } from '@/components/welcome/Invite';
import { cn } from '@/lib/utils/cn';
import { createHref } from '@/lib/view/create-day';
import { dayState, firstMark, misfitOf, misfitText, type DayMark } from '@/lib/view/day-state';
import { answerBy } from '@/lib/view/deadline';
import { matchView } from '@/lib/view/match-view';
import { expiryOf, onDay } from '@/lib/view/my-tasks';
import { jumpText, nextDayWith } from '@/lib/view/next-day';
import { mustAnswer, placeOf, standingOf, type Standing } from '@/lib/view/standing';
import { Aside, FindMates } from './Aside';

const urlFor = (day: Day, all: boolean): string => `/app?dia=${day}${all ? '&todos=1' : ''}`;

/** «Para ti»: los suyos, los que espera o le ofrecen, y los que encajan con su nivel y tipo. */
function suits(m: Match, me: Joiner, standing: Standing): boolean {
  if (standing !== null) return true;
  return seatsFor(m, me.id, me.gender) > 0 && kindFits(m.kind, me.gender) && (me.elo === null || inRange(me.elo, m.range));
}

const MARK: Readonly<Partial<Record<NonNullable<Standing>, DayMark>>> = { juegas: 'juegas', plaza: 'plaza', invitacion: 'invitan', espera: 'espera' };

function noteFor(m: Match, me: string, standing: Standing, now: number): CardNote | null {
  const waiter = waiterOf(m, me);
  if (standing === 'plaza') return { text: 'Tienes plaza', detail: answerBy(waiter?.until ?? 0, now) };
  if (standing === 'invitacion') return { text: 'Te invitan a este partido', detail: null };
  if (standing === 'espera') return { text: `Posición ${placeOf(m, me)} en la lista de espera`, detail: 'Si te toca una plaza, te avisamos.' };
  return standing === 'libre' && waiter ? { text: 'Hay una plaza libre', detail: 'Entra quien llegue antes.' } : null;
}

const byNeed = (a: Match, b: Match): number => a.time.localeCompare(b.time) || b.players.length - a.players.length;

const daysFrom = (today: Day): ReadonlyArray<Day> => Array.from({ length: MAX_DAYS_AHEAD + 1 }, (_, i) => addDays(today, i));
const chosenDay = (days: ReadonlyArray<Day>, dia: unknown): Day => days.find((d) => d === dia) ?? days[0];

/** El día va en el título, para que el lector de pantalla lo diga al cambiar. */
export async function generateMetadata({ searchParams }: PageProps<'/app'>): Promise<Metadata> {
  const [{ dia }, deps] = await Promise.all([searchParams, freshDeps()]);
  return { title: `Partidos del ${dayLong(chosenDay(daysFrom(dayOf(deps.now())), dia))}` };
}

export default async function MatchesPage({ searchParams }: PageProps<'/app'>) {
  const { member: me } = await requireActive();
  const { dia, todos } = await searchParams;
  const deps = await freshDeps();
  const { store } = deps;
  const { mine: own, tasks, who, now } = await tasksOfMember(deps, me);
  const today = dayOf(now);
  const days = daysFrom(today);
  const day = chosenDay(days, dia);
  const all = todos === '1';

  const matches = await store.listScheduled(today, days[MAX_DAYS_AHEAD], me.id);
  const [people, availability, wishes] = await Promise.all([peopleIn(store, matches), store.social.getAvailability(me.id), store.social.wishes(me.id, days[1])]);
  const busyOn = (d: Day) => own.some((m) => m.day === d);
  const standing = new Map(matches.map((m) => [m.id, standingOf(m, who, now, busyOn(m.day))]));
  const of = (m: Match): Standing => standing.get(m.id) ?? null;
  const fits = (m: Match) => suits(m, who, of(m));
  const canWait = (m: Match) => waitBlock(m, who, { now, busyThatDay: busyOn(m.day), hasLink: false }) === null;
  const visible = matches.filter((m) => all || fits(m));

  const ofDay = matches.filter((m) => m.day === day);
  const fitting = ofDay.filter(fits).length;
  const list = visible.filter((m) => m.day === day).toSorted(byNeed);
  const playing = list.filter((m) => of(m) === 'juegas');
  const others = list.filter((m) => of(m) !== 'juegas');
  const personal = onDay(tasks, day, matches.map((m) => m.id));
  const next = matches.find((m) => isPlayer(m, me.id));
  const mustBook = next !== undefined && tasks.some((t) => t.match === next.id);
  const state = dayState(ofDay.map((m) => ({ full: isFull(m), canWait: canWait(m) })), list.length);
  // Los propios no cuentan: ya salen en «Tu próximo partido».
  const elsewhere = visible.filter((m) => !isPlayer(m, me.id)).map((m) => m.day);
  const later = nextDayWith(elsewhere, day, today);
  const when = day === today ? 'hoy' : `el ${weekdayOf(day)}`;
  const hasAlerts = availability.on && availability.slots.length > 0;

  const isNew = me.played === 0 && own.length === 0 && tasks.length === 0 && wishes.length === 0 && !hasAlerts;

  const actionFor = (m: Match): CardAction => {
    const s = of(m);
    if (s === 'juegas') return null;
    if (mustAnswer(s)) return 'responder';
    if (s === 'libre') return 'unirse';
    return s !== 'espera' && canWait(m) ? 'esperar' : null;
  };
  const marksOn = (d: Day): ReadonlyArray<DayMark> => [
    ...matches.filter((m) => m.day === d).flatMap((m) => { const s = of(m); return (s && MARK[s]) ?? []; }),
    ...onDay(tasks, d, matches.map((m) => m.id)).map((t) => t.day.mark),
  ];
  const stepTo = (by: 1 | -1) => {
    const to = days[days.indexOf(day) + by];
    return to ? { href: urlFor(to, all), name: dayLong(to) } : null;
  };
  const cards = (items: ReadonlyArray<Match>) => (
    <div className={cn('aparece grid grid-cols-1 gap-4', items.length > 1 && 'md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2')}>
      {items.map((m) => <MatchCard key={m.id} match={matchView(m, people, me.id)} action={actionFor(m)} note={noteFor(m, me.id, of(m), now)} gender={me.gender} />)}
    </div>
  );

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-10">
      <Expiry {...expiryOf(tasks, now)} />
      <div className="flex min-w-0 flex-col gap-5">
        {me.elo === null && (
          <Banner tone="aviso">
            <p className="font-semibold">Te falta el nivel para poder jugar.</p>
            <Link href="/nivel" className="enlace inline-flex min-h-12 items-center">Contestar cinco preguntas</Link>
          </Banner>
        )}
        <InviteWaiting who={me.id} />
        {next && <NextMatch match={matchView(next, people, me.id)} today={today} todo={mustBook ? 'Te toca reservar' : null} />}
        <TaskStrip tasks={tasks} shown={next?.id ?? null} />
        {me.elo !== null && (isNew ? <FirstSteps /> : <FindMates marked={wishes.length} className="lg:hidden" />)}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-3">
            <h1 id="encuentra" className="scroll-mt-24 text-pagina">Encuentra partido</h1>
            <DaySteps before={stepTo(-1)} after={stepTo(1)} />
          </div>
          <DayNav selected={day} days={days.map((d) => ({
            day: d, count: visible.filter((m) => m.day === d).length, total: matches.filter((m) => m.day === d).length, mark: firstMark(marksOn(d)), href: urlFor(d, all),
          }))} />
          <p className="text-menor text-tinta-suave">{all ? 'El número indica los partidos abiertos de cada día y los tuyos.' : 'El número indica los partidos que encajan contigo.'}</p>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div className="min-w-0">
            <h2 className="text-hora"><span className="sr-only">Partidos del </span>{capital(dayLong(day))}</h2>
            <p className="text-menor text-tinta-suave">
              {now >= bookingOpensAt(day) ? 'La pista ya se puede reservar en el Área de Socios.' : `La pista se reserva en el Área de Socios desde el ${weekdayOf(addDays(day, -1))} a las 00:00.`}
            </p>
          </div>
          {ofDay.length > 0 && (all || (fitting > 0 && fitting !== ofDay.length)) && (
            <Segments label="Qué partidos ver" options={[
              { href: urlFor(day, false), text: 'Para ti', count: fitting, on: !all }, { href: urlFor(day, true), text: 'Todos', count: ofDay.length, on: all },
            ]} />
          )}
        </div>

        <DayTasks rows={personal} />
        {playing.length > 0 && <section aria-labelledby="tu-partido" className="flex flex-col gap-3"><h2 id="tu-partido" className="text-seccion">Tu partido</h2>{cards(playing)}</section>}
        {others.length > 0 && (
          <section key={`${day}${all}`} aria-labelledby="abiertos" className="flex flex-col gap-3">
            <h2 id="abiertos" className={playing.length + personal.length > 0 ? 'text-seccion' : 'sr-only'}>{playing.length > 0 ? 'Otros partidos' : 'Partidos abiertos'}</h2>
            {playing.length > 0 && <Banner>Ya juegas este día, así que no puedes unirte a otro.</Banner>}
            {cards(others)}
          </section>
        )}
        {state !== 'lista' && (
          <DayEmpty
            key={day} state={state} day={day} isToday={day === today} total={ofDay.length} reasons={misfitText(ofDay.map((m) => misfitOf(m, who)))} allHref={urlFor(day, true)} alerts={hasAlerts ? 'Cambiar mis alertas' : 'Avísame si sale un partido'}
            busy={personal.length > 0} later={later && { text: jumpText(later.name, elsewhere.filter((d) => d === later.day).length), href: urlFor(later.day, all) }}
          />
        )}
      </div>

      <Aside me={me} marked={wishes.length} createHref={state === 'lista' && playing.length === 0 ? createHref(day) : null} when={when} alerts={state === 'vacio' ? null : availabilityText(availability)}>
        <CompetitionsRow deps={deps} />
      </Aside>
    </div>
  );
}
