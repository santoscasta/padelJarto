import type { Metadata } from 'next';
import { inviteFor, joinBlock, passText, waitBlock } from '@/lib/domain/access';
import { notFound } from 'next/navigation';
import { PushPrompt } from '@/components/push/PushPrompt';
import { ScoreCard } from '@/components/match/ScoreCard';
import { Back } from '@/components/ui/Back';
import { Expiry } from '@/components/ui/Expiry';
import { Banner } from '@/components/ui/Notice';
import { levelOf } from '@/lib/domain/level';
import { isPlayer, SEATS } from '@/lib/domain/match';
import { capital, dayLong } from '@/lib/domain/time';
import { freshDeps, peopleIn } from '@/lib/queries';
import { canSee } from '@/lib/service/matches';
import { invitablePeople } from '@/lib/service/seats';
import { pushKeys } from '@/lib/service/push';
import { can } from '@/lib/domain/roles';
import { requireActive } from '@/lib/session';
import type { Store } from '@/lib/store/types';
import { competitionIn, originOf, type Origin } from '@/lib/view/origin';
import { chatView } from '@/lib/view/chat';
import { detailOf } from './detail';
import { MatchPanel } from './MatchPanel';

export const metadata: Metadata = { title: 'Partido' };

const one = (v: string | string[] | undefined): string | null => (typeof v === 'string' ? v : null);
const TASKS = ['pista', 'responder', 'mensajes'] as const;
const MESSAGES_SHOWN = 300;
const UUID = /^[0-9a-f-]{36}$/i;

/** Vuelve a donde se estaba; quien llega por un enlace de fuera, al día del partido. */
async function backTo(store: Store, de: string | null, day: string): Promise<Origin> {
  const id = competitionIn(de);
  const competition = id && (await store.competitions.get(id))?.competition;
  if (competition) return { href: `/app/competiciones/${id}`, name: competition.name };
  return originOf(de) ?? { href: `/app?dia=${day}`, name: 'Inicio' };
}

export default async function MatchPage({ params, searchParams }: PageProps<'/app/partidos/[id]'>) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const { member: me, role } = await requireActive(`/app/partidos/${encodeURIComponent(id)}`);
  const isAdmin = can(role, 'partidos');
  const reviews = can(role, 'resultados');
  const deps = await freshDeps();
  const { store, now: clock } = deps;
  const match = UUID.test(id) ? await store.getMatch(id) : null;
  const code = one(query.c);
  if (!match || !canSee(match, { id: me.id, seesAll: reviews }, code)) notFound();

  const now = clock();
  const inside = isPlayer(match, me.id);
  const { social } = store;
  const inviter = inviteFor(match, me.id)?.by;
  const [messages, unread] = inside ? await Promise.all([store.chat.messages(match.id, MESSAGES_SHOWN), store.chat.unread(match.id)]) : [[], []];
  const [people, mine, hours, taken, levels] = await Promise.all([
    peopleIn(store, [match], [...(inviter ? [inviter] : []), ...messages.map((x) => x.memberId), ...match.invites.filter((i) => i.by === me.id).map((i) => i.memberId)]), store.listForMember(me.id), store.getHours(), store.courtsTaken(match.day),
    inside && match.status === 'cerrado' ? store.levelsIn([match.id]) : [],
  ]);
  const [{ companions, partners }, hopeful, reported, repeated, mutes] = await Promise.all([
    invitablePeople(deps, me.id), inside ? [] : social.hopefulFor(me.id),
    inside ? social.absencesBy(me.id) : [], inside ? social.repeatOf(match.id) : null,
    inviter ? social.mutes(me.id) : [],
  ]);
  const who = { id: me.id, elo: me.elo, level: me.elo === null ? null : levelOf(me.elo), gender: me.gender };
  const opts = { now, busyThatDay: mine.some((m) => m.day === match.day && m.id !== match.id), hasLink: code === match.code };
  const block = inside ? null : joinBlock(match, who, opts);
  const detail = detailOf({
    match, people, me, isAdmin, now, block, waitBlock: inside ? null : waitBlock(match, who, opts), pass: inside ? null : passText(match, who, opts), code, hours, taken,
    companions, partners, hopeful, reported, repeated, mutes, from: one(query.de),
    chat: inside ? chatView({ match, messages, people, viewerId: me.id, now, isNew: unread.some((u) => u.memberId === me.id) }) : null,
  });
  const back = await backTo(store, one(query.de), match.day);
  const task = TASKS.find((t) => t === one(query.tarea)) ?? null;
  const wanted = SEATS.find((s) => String(s) === one(query.plaza) && !detail.view.seats[s - 1]) ?? null;
  const publicKey = inside && detail.editable ? (await pushKeys(deps)).publicKey : null;
  // Quien revisa ve los tanteos, pero los apellidos solo los ven quienes han jugado.
  const showScores = inside || reviews;

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-5 lg:max-w-none">
      <Back href={back.href}>{back.name}</Back>
      <Expiry inMs={detail.expiresIn} text="Ha terminado el plazo para responder." />
      {query.creado && inside && <Banner tone="bien" role="status">{match.repeatOf && match.invites.length > 0 ? 'Partido creado. Hemos invitado a los demás.' : 'Partido creado. Compártelo para completar los cuatro.'}</Banner>}
      <MatchPanel key={task} task={task} detail={detail} title={capital(dayLong(match.day))} alerts={publicKey && <PushPrompt memberId={me.id} publicKey={publicKey} />} initialSeat={['unirse', 'turno', 'invitado'].includes(detail.step.do) ? wanted : null}>
        {match.final && <ScoreCard friendly={match.friendly} title="Resultado" proposal={match.final} people={people} viewerId={me.id} full={inside} levels={levels} />}
        {!match.final && showScores && match.proposal && (
          <ScoreCard friendly={match.friendly} title={match.counter ? 'Primera versión' : 'Resultado apuntado'} proposal={match.proposal} people={people} viewerId={me.id} full={inside} />
        )}
        {!match.final && showScores && match.counter && <ScoreCard friendly={match.friendly} title="La otra versión" proposal={match.counter} people={people} viewerId={me.id} full={inside} />}
      </MatchPanel>
    </div>
  );
}
