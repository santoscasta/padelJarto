'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Lock } from 'lucide-react';
import { moveSeat } from '@/app/actions/matches';
import { NotPlayed } from '@/components/competition/FixtureAnswer';
import { freeSeatLabel, Pista } from '@/components/match/Pista';
import { CourtLine } from '@/components/match/CourtLine';
import { factsOf } from '@/lib/view/facts';
import { Tag } from '@/components/match/Tag';
import { ErrorText } from '@/components/ui/Notice';
import { useAct } from '@/components/ui/useAct';
import { partnerSeat, seatFits, SEATS, type Seat } from '@/lib/domain/match';
import { cn } from '@/lib/utils/cn';
import { CourtBlock } from './CourtBlock';
import type { MatchDetail } from './detail';
import { MainAction, MATCH_DAY_ID, MATCH_TIME_ID } from './MainAction';
import { MatchSheets, type SheetName } from './MatchSheets';
import { Messages, MESSAGES_ID, MessagesLink } from './Messages';
import { MoreActions } from './MoreActions';
import { useStepNews } from './useStepNews';

type Props = { detail: MatchDetail; title: string; initialSeat: Seat | null; task: 'pista' | 'responder' | 'mensajes' | null; alerts: ReactNode; children: ReactNode };

/** Con estos pasos, quien mira puede entrar ahora. */
const CAN_JOIN: ReadonlyArray<string> = ['unirse', 'turno', 'invitado'];
const ANSWERS: ReadonlyArray<string> = ['turno', 'invitado'];
const RESULTS: ReadonlyArray<string> = ['confirmar', 'responder'];

export function MatchPanel({ detail: d, title, initialSeat, task, alerts, children }: Props) {
  // Quien viene de «Unirme» ya ha elegido plaza: solo le falta confirmar.
  const [wanted, setSheet] = useState<SheetName | null>(initialSeat && CAN_JOIN.includes(d.step.do) ? 'unirse' : null);
  // Si el turno vence con la hoja abierta, se cierra: confirmar ya no serviría.
  const sheet = wanted === 'unirse' && !CAN_JOIN.includes(d.step.do) ? null : wanted;
  const target = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const news = useStepNews(d.step, sheet, heading);
  useEffect(() => {
    const goal = task === 'mensajes' ? document.getElementById(MESSAGES_ID) : task && target.current?.querySelector<HTMLElement>('h2');
    if (goal) goal.focus();
  }, [task]);
  const [seat, setSeat] = useState<Seat | null>(initialSeat);
  const { run, pending, error } = useAct();
  const { view: m } = d;
  const canTake = (n: Seat) => !m.seats[n - 1] && !d.kept.includes(n) && (!m.mixed || seatFits('mixto', n, d.gender));
  // A quien le guardan plaza como pareja se le propone la de al lado.
  const host = d.step.do === 'turno' ? m.seats.findIndex((s) => s?.memberId === d.inviter?.id) : -1;
  const beside = host >= 0 ? partnerSeat(SEATS[host]) : null;
  const chosen = [seat, beside].find((n) => n && canTake(n)) ?? SEATS.find(canTake) ?? 1;
  // En un cruce cada uno tiene su sitio.
  const canPick = !d.fixture
    && (['unirse', 'turno'].includes(d.step.do) || (d.step.do === 'invitado' && !d.step.block) || (d.editable && d.isPlayer));

  const pick = (n: Seat) => {
    if (d.isPlayer) {
      if (!pending) run(() => moveSeat(m.id, n));
      return;
    }
    setSeat(n);
    setSheet('unirse');
  };
  const facts = [m.range, ...factsOf(m), d.isOrganizer ? 'Tú organizas' : d.organizer && `Organiza ${d.organizer}`].filter(Boolean).join(' · ');
  const answerFirst = d.mustAnswer || ANSWERS.includes(d.step.do);
  const resultFirst = RESULTS.includes(d.step.do);
  const courtFirst = d.isPlayer && d.editable && (d.step.do === 'cambiar-hora' || task === 'pista' || (d.duty !== null && (d.full || (d.duty.mine && d.duty.now))));
  const mainFirst = answerFirst || resultFirst;
  // Mientras se puede escribir, hablar va antes que la gestión: en el móvil, bajo la pista; en ancho, en su propia columna.
  const chatUp = d.chat !== null && !d.chat.closed;
  // Al leerlos, el aviso de arriba se queda hasta salir de la ficha: si desapareciera, la pantalla daría un salto.
  const [hadNews, setHadNews] = useState(false);
  if (d.chat?.isNew && !hadNews) setHadNews(true);
  const showLink = d.chat && (hadNews || !chatUp || mainFirst || courtFirst);
  // Si solo falta la pista, lo cuenta entero su bloque, que va el primero.
  const mainAction = !mainFirst && !(courtFirst && d.full && d.duty) && <MainAction detail={d} open={setSheet} />;

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,400px)] lg:grid-rows-[auto_1fr] lg:gap-x-10">
      {/* Siempre está: una zona que nace ya con el texto no se anuncia. */}
      <div id="novedad" role="status" className="sr-only">{news}</div>
      <div className="flex min-w-0 flex-col gap-5">
        <header className="flex flex-col gap-2">
          <h1 ref={heading} id={MATCH_DAY_ID} tabIndex={-1} aria-describedby={news ? 'novedad' : undefined} className="text-pagina">{title}</h1>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p id={MATCH_TIME_ID} className="cifras text-hora">{m.time}–{m.end}</p>
            <Tag tag={d.tag} />
          </div>
          <p className="flex flex-wrap items-center gap-x-3 text-tinta-suave">
            {m.visibility === 'privado' && <span className="inline-flex items-center gap-1"><Lock aria-hidden="true" size={18} />{d.fixture ? 'Solo para estas dos parejas' : 'Privado'}</span>}
            {d.fixture && <strong className="text-tinta">{d.fixture}</strong>}
            <span>{facts}</span>
            {m.court && <CourtLine court={m.court} />}
          </p>
          {/* En ancho, los mensajes abiertos ya están al lado. */}
          {d.chat && showLink && <MessagesLink chat={d.chat} strong={hadNews} className={cn(chatUp && 'lg:hidden')} />}
        </header>
        {/* Quien tiene algo que contestar o una pista que reservar lo ve antes que nada. */}
        {resultFirst && children}
        <div ref={target} className="contents">
          {mainFirst && <MainAction detail={d} open={setSheet} />}
          {courtFirst && <CourtBlock first detail={d} open={setSheet} />}
        </div>
        <Pista
          big linkPlayers seats={m.seats} mixed={m.mixed} expected={m.expected} justJoined={d.justJoined}
          free={canPick ? (n) => (canTake(n) ? {
            onPick: () => pick(n), chosen: !d.isPlayer && seat === n,
            label: freeSeatLabel(m.seats, n, d.isPlayer ? 'Pasarme a' : 'Unirme en'),
          } : null) : undefined}
        />
        {d.canArrange && <button className="enlace -mt-3 min-h-12 self-start" onClick={() => setSheet('posiciones')}>Cambiar las posiciones</button>}
        <div className="flex flex-col gap-1 empty:hidden">
          {canPick && d.isPlayer && SEATS.some(canTake) && <p className="text-menor text-tinta-suave">Para cambiar de plaza, pulsa una libre.</p>}
          {m.friendly && d.isPlayer && <p className="text-menor text-tinta-suave">Es amistoso: si apuntáis el resultado, no mueve el nivel.</p>}
          {m.seats.some((s) => s?.provisional) && <p className="text-menor text-tinta-suave">≈ Nivel provisional: lleva menos de 10 partidos.</p>}
        </div>
        {d.waiting && <p className="font-semibold">{d.waiting}</p>}
        {d.invited && <p>{d.invited}</p>}
        <ErrorText>{error}</ErrorText>
        {!resultFirst && children}
        {chatUp ? mainAction : alerts}
      </div>

      {chatUp && d.chat && <Messages matchId={m.id} chat={d.chat} className="lg:sticky lg:top-24 lg:col-start-2 lg:row-span-2 lg:row-start-1" />}
      <div className={cn('flex min-w-0 flex-col gap-6', !chatUp && 'lg:sticky lg:top-24 lg:col-start-2 lg:row-span-2 lg:row-start-1')}>
        {!chatUp && mainAction}
        {d.fixture && d.isPlayer && d.status === 'por_resultado' && <NotPlayed matchId={m.id} />}
        {d.isPlayer && d.editable && !courtFirst && <CourtBlock detail={d} open={setSheet} />}
        {chatUp && alerts}
        <MoreActions detail={d} open={setSheet} />
      </div>
      {!chatUp && d.chat && <Messages matchId={m.id} chat={d.chat} />}
      <MatchSheets detail={d} sheet={sheet} seat={chosen} onSeat={setSeat} onOpen={setSheet} onClose={() => setSheet(null)} />
    </div>
  );
}
