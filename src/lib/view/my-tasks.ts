/** Todo lo que alguien espera de quien mira, con lo que vence antes delante. Es la única lista: de ella salen los totales. */
import { awaiting, isPlayer, resultClosesAt, type Joiner, type Match } from '@/lib/domain/match';
import { DAY_MS, startOf, type Clock, type Day } from '@/lib/domain/time';
import { waiterOf } from '@/lib/domain/waitlist';
import type { FixtureTask } from '@/lib/competitions/summary';
import type { DayMark } from './day-state';
import { answerBy, matchLine } from './deadline';
import { isMyTurn } from './next-step';
import { standingOf } from './standing';

export type MyTask = Readonly<{
  id: string; href: string; text: string;
  /** «Responde hoy antes de las 14:08», si hay un plazo para contestar. */
  deadline: string | null;
  /** De qué partido o competición se habla. */
  detail: string;
  /** Con qué se ordena: cuándo deja de tener sentido. */
  until: number;
  /** Caduca pronto o se la puede llevar otra persona. */
  soon: boolean;
  /** Otra persona espera la respuesta. */
  answer: boolean;
  /** El partido del que habla, si es de uno. */
  match: string | null;
  /** Qué enseñar en el día del partido a quien aún no está dentro. */
  day: Readonly<{ day: Day; time: Clock; name: string; about: string | null; mark: DayMark }> | null;
}>;
type Input = Readonly<{
  /** Partidos en los que juega. */
  mine: ReadonlyArray<Match>;
  /** Partidos donde espera plaza o le invitan. */
  hopeful: ReadonlyArray<Match>;
  /** Partidos en los que ya ha dicho que alguien no vino. */
  excused: ReadonlyArray<string>;
  fixtures: ReadonlyArray<FixtureTask>;
  who: Joiner; now: number;
}>;

const taskFor = (m: Match, text: string, patch: Partial<MyTask> = {}): MyTask => ({
  id: m.id, href: `/app/partidos/${m.id}`, text, deadline: null, detail: matchLine(m), until: startOf(m),
  soon: false, answer: false, match: m.id, day: null, ...patch,
});
const answering = (m: Match): string => `/app/partidos/${m.id}?tarea=responder`;

type Hopes = Pick<Input, 'mine' | 'hopeful' | 'who' | 'now'>;
const standingIn = ({ mine, who, now }: Hopes, m: Match) => standingOf(m, who, now, mine.some((x) => x.day === m.day));

/** Partidos en los que solo queda esperar. */
export const hopesOf = (input: Hopes): ReadonlyArray<Match> => input.hopeful.filter((m) => standingIn(input, m) === 'espera');

function hopeTask(input: Hopes, m: Match): MyTask | null {
  const day = (name: string, mark: DayMark) => ({ day: m.day, time: m.time, name, about: null, mark });
  switch (standingIn(input, m)) {
    case 'plaza': {
      const until = waiterOf(m, input.who.id)?.until ?? 0;
      return taskFor(m, 'Tienes plaza', { href: answering(m), deadline: answerBy(until, input.now), until, soon: true, answer: true, day: day('Tienes plaza', 'plaza') });
    }
    case 'libre': return waiterOf(m, input.who.id)
      ? taskFor(m, 'Hay una plaza libre: entra quien llegue antes', { soon: true, day: day('Plaza libre', 'libre') }) : null;
    case 'invitacion': return taskFor(m, 'Te invitan a un partido', {
      href: answering(m), answer: true, day: day(m.visibility === 'privado' ? 'Invitación privada' : 'Te invitan', 'invitan'),
    });
    default: return null;
  }
}

function ownTask(m: Match, now: number): MyTask {
  if (m.status === 'programado') return taskFor(m, 'Te toca reservar', { href: `/app/partidos/${m.id}?tarea=pista`, soon: true });
  if (m.status === 'por_resultado') return taskFor(m, 'Apunta el resultado', { until: resultClosesAt(m) });
  const until = awaiting(m)?.until ?? 0;
  return taskFor(m, m.status === 'propuesto' ? 'Confirma el resultado' : 'Responde a la otra versión', {
    until, deadline: answerBy(until, now), answer: true,
  });
}

const fixtureTask = (f: FixtureTask): MyTask => ({
  id: f.id, href: f.match ? `${f.href}?tarea=responder` : f.href, text: f.text, deadline: null, detail: f.title, until: f.until,
  soon: false, answer: f.answer, match: null,
  day: f.match && { day: f.match.day, time: f.match.time, name: 'Fecha propuesta, sin confirmar', about: f.match.name, mark: 'fecha' },
});

export function myTasks(input: Input): ReadonlyArray<MyTask> {
  const { mine, hopeful, excused, fixtures, who, now } = input;
  // Quien ha dicho que alguien no vino ya no tiene que apuntar el resultado.
  const due = mine.filter((m) => isPlayer(m, who.id) && isMyTurn(m, who.id, now) && !(m.status === 'por_resultado' && excused.includes(m.id)));
  const all = [...hopeful.flatMap((m) => hopeTask(input, m) ?? []), ...due.map((m) => ownTask(m, now)), ...fixtures.map(fixtureTask)];
  return all.toSorted((a, b) => Number(b.soon) - Number(a.soon) || a.until - b.until);
}

export type TaskSplit = Readonly<{ own: MyTask | null; first: ReadonlyArray<MyTask>; rest: ReadonlyArray<MyTask> }>;
/** La del próximo partido va en su tarjeta; a la vista, la más urgente y lo que vence en un día; el resto, plegado. */
export function splitTasks(tasks: ReadonlyArray<MyTask>, nextMatch: string | null, now: number): TaskSplit {
  const own = tasks.find((t) => t.match !== null && t.match === nextMatch) ?? null;
  const others = tasks.filter((t) => t !== own);
  const urgent = (t: MyTask, i: number) => i === 0 || t.soon || (t.deadline !== null && t.until - now < DAY_MS);
  return { own, first: others.filter(urgent), rest: others.filter((t, i) => !urgent(t, i)) };
}

/** El primer plazo que vence de los que se están enseñando: en cuántos milisegundos y qué decir entonces. */
export function expiryOf(tasks: ReadonlyArray<MyTask>, now: number): Readonly<{ inMs: number | null; text: string }> {
  const [first] = tasks.filter((t) => t.deadline).toSorted((a, b) => a.until - b.until);
  return first ? { inMs: first.until - now, text: `Ha terminado el plazo para responder. ${first.detail}` } : { inMs: null, text: '' };
}

export const tasksText = (n: number): string => (n === 1 ? 'Ver la tarea' : `Ver las ${n} tareas`);

export type DayRow = MyTask & Readonly<{ day: NonNullable<MyTask['day']> }>;
/** Lo de ese día que no está en la lista abierta: invitaciones privadas y fechas propuestas. `listed`: lo que ya se ve. */
export const onDay = (tasks: ReadonlyArray<MyTask>, day: Day, listed: ReadonlyArray<string>): ReadonlyArray<DayRow> =>
  tasks.filter((t): t is DayRow => t.day?.day === day && !listed.includes(t.match ?? ''))
    .toSorted((a, b) => a.day.time.localeCompare(b.day.time));

/** Qué pide cada aviso: contestar a alguien o hacer algo. Los demás solo informan. */
const ASKS: Readonly<Record<string, 'contestar' | 'hacer'>> = {
  turno: 'contestar', invitacion: 'contestar', confirmar: 'contestar', responder: 'contestar', discutido: 'contestar',
  pareja_propuesta: 'contestar', fecha_propuesta: 'contestar',
  plaza_libre: 'hacer', apuntar: 'hacer', reserva_abierta: 'hacer', cruce_sin_fecha: 'hacer',
};
const pathOf = (href: string): string => href.split('?')[0];
/** Si lo que pedía un aviso sigue pendiente. Nulo si no pedía nada. */
export function isPending(n: Readonly<{ kind: string; href: string }>, tasks: ReadonlyArray<MyTask>): boolean | null {
  const asked = Object.hasOwn(ASKS, n.kind) ? ASKS[n.kind] : null;
  if (!asked) return null;
  return tasks.some((t) => t.answer === (asked === 'contestar') && pathOf(t.href) === pathOf(n.href));
}
