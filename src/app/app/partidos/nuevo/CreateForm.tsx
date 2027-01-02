'use client';
import { useState, type FormEvent } from 'react';
import { ChevronDown } from 'lucide-react';
import { createMatch } from '@/app/actions/matches';
import { Checks } from '@/components/ui/Checks';
import { Choice } from '@/components/ui/Choice';
import { Banner } from '@/components/ui/Notice';
import { useAct } from '@/components/ui/useAct';
import { rangeAround, type RangeKind } from '@/lib/domain/level';
import { COURTS, kindText, rangeText, SEATS, seatFits, type Gender, type MatchKind, type Visibility } from '@/lib/domain/match';
import { MATCH_MINUTES, plusMinutes } from '@/lib/domain/time';
import type { SeatView } from '@/lib/view/match-view';
import { joinNames } from '@/lib/view/text';
import { choose, splitInvited } from './invited';
import { jumpTo } from './jump';
import { KindFold } from './KindFold';
import { LeftOut } from './LeftOut';
import { kindOptions, rangeOptions } from './options';
import { Review } from './Review';
import type { Companion, DayChoice, Repeat } from './types';
import { When } from './When';

type Props = {
  companions: ReadonlyArray<Companion>; repeat: Repeat | null; days: ReadonlyArray<DayChoice>; initialDay: string; gone: string | null;
  elo: number; gender: Gender; me: SeatView;
};

const MISSING = [
  null, 'Uno de los cuatro ya no puede jugar.', 'Dos de los cuatro ya no pueden jugar.', 'Ninguno de los otros tres puede jugar ya.',
] as const;
const PRIVATE_HINT = 'Cualquier socio con el enlace puede verlo y apuntarse, sin aprobación y con cualquier nivel. No sale en Inicio. Los administradores también lo ven.';

function InviteFold({ options, value, again, onChange }: { again: boolean; options: ReadonlyArray<Companion>; value: ReadonlyArray<string>; onChange: (v: ReadonlyArray<string>) => void }) {
  return (
    <details className="plegado" open={again || undefined}>
      <summary className="flex min-h-12 items-center justify-between gap-3 font-semibold">
        <span>{again ? 'Invitar a los de la otra vez' : 'Invitar a compañeros'} <span className="font-normal text-tinta-suave">{value.length > 0 ? `(${value.length})` : '(opcional)'}</span></span><ChevronDown aria-hidden="true" />
      </summary>
      <div className="flex flex-col gap-3 pt-3">
        <p>{again ? 'Les llegará una invitación. Nadie ocupa plaza hasta que acepta.' : 'Entran los primeros que acepten.'}</p>
        {options.length === 0
          ? <p className="text-tinta-suave">Ninguno de tus compañeros encaja con este nivel y tipo.</p>
          : <Checks name="invitar" legend="Compañeros" hideLegend value={value} onChange={onChange} options={options.map((c) => ({ value: c.id, label: c.name, hint: c.hint }))} />}
      </div>
    </details>
  );
}

export function CreateForm({ companions, repeat, days, initialDay, gone, elo, gender, me }: Props) {
  const [day, setDay] = useState(initialDay);
  const [movedDay, setMovedDay] = useState(false);
  const [time, setTime] = useState<string | null>(repeat?.time ?? null);
  const [visibility, setVisibility] = useState<Visibility>(repeat ? 'privado' : 'abierto');
  const [picked, setPicked] = useState<ReadonlyArray<string>>(repeat ? companions.map((c) => c.id) : []);
  const [range, setRange] = useState<RangeKind>('parecido');
  const [kind, setKind] = useState<MatchKind>(repeat && kindOptions(gender).some((o) => o.value === repeat.kind) ? repeat.kind : 'todos');
  const [friendly, setFriendly] = useState(repeat?.friendly ?? false);
  const [hasCourt, setHasCourt] = useState(false);
  const [court, setCourt] = useState<number | null>(null);
  const [tried, setTried] = useState(false);
  const { run, pending, error } = useAct();

  const choice = days.find((d) => d.day === day) ?? days[0];
  // Al repetir, la fecha no se hereda: hay que elegirla.
  const noDay = repeat !== null && !movedDay;
  const hour = noDay ? null : choice.hours.find((h) => h.time === time && h.courts.length < COURTS.length) ?? null;
  const open = visibility === 'abierto';
  const span = rangeAround(elo, range);
  const { fitting, invited, offLevel, offKind } = splitInvited(companions, picked, { open, range: span, kind });
  const leftOut = [...offLevel, ...offKind];
  const wantsCourt = hasCourt && !noDay && !choice.opens;
  const all = kindOptions(gender);
  const kinds = open && all.length > 1 ? all : [];
  const mixed = open && kind === 'mixto';
  const mySeat = mixed ? SEATS.find((s) => seatFits('mixto', s, gender)) ?? 1 : 1;
  const counts = friendly ? 'Amistoso: el nivel no cambia' : 'Puntuable: mueve el nivel de los cuatro';
  const features = (count: string) => [kinds.length > 0 && kindText[kind], count].filter(Boolean).join(' · ');
  const missingCourt = tried && wantsCourt && !court ? 'Elige el número de pista.' : null;
  const button = invited.length > 0 ? `Crear e invitar a ${invited.length}` : open ? 'Publicar partido' : 'Crear partido privado';

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!hour) { jumpTo(noDay ? ['dia'] : ['hora']); return; }
    if (wantsCourt && !court) { jumpTo(['pista']); return; }
    if (choice.busy) return;
    run(() => createMatch({
      day, time: hour.time, visibility, range, kind, friendly, court: wantsCourt ? court : null,
      repeatOf: repeat?.id, invite: invited.map((c) => c.id),
    }));
  };

  return (
    <form onSubmit={submit} noValidate className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-12">
      <div className="flex min-w-0 flex-col gap-7">
        <When
          days={days} choice={choice} noDay={noDay} gone={movedDay ? null : gone} time={noDay ? time : hour?.time ?? null} onTime={setTime} error={tried && !hour ? (noDay ? 'Elige un día.' : 'Elige una hora.') : null}
          onDay={(d) => { setDay(d); setMovedDay(true); setCourt(null); }}
        />

        <section id="con-quien" className="grupo" aria-labelledby="titulo-con-quien">
          <h2 id="titulo-con-quien" className="text-hora">Con quién</h2>
          {repeat && MISSING[repeat.missing] && <Banner tone="aviso">{MISSING[repeat.missing]}</Banner>}
          <div>
            <Choice<Visibility>
              name="visibilidad" legend="Quién puede verlo" columns={2} value={visibility} onChange={setVisibility}
              options={[
                { value: 'abierto', label: 'Abierto', hint: 'Todos los socios' }, { value: 'privado', label: 'Privado', hint: 'Quien tenga el enlace' },
              ]}
            />
            {!open && <p className="mt-2 text-menor text-tinta-suave">{PRIVATE_HINT}</p>}
          </div>
          {open && (
            <div>
              <Choice<RangeKind> name="nivel" legend="Nivel" columns={3} value={range} onChange={setRange} options={rangeOptions(elo)} />
              <LeftOut people={offLevel} by="este nivel" />
            </div>
          )}
          {companions.length > 0 && <InviteFold again={repeat !== null} options={fitting} value={invited.map((c) => c.id)} onChange={(v) => setPicked(choose(picked, fitting, v))} />}
        </section>

        <section id="tipo" className="grupo" aria-labelledby="titulo-tipo">
          <h2 id="titulo-tipo" className="text-hora">Tipo de partido</h2>
          <KindFold
            summary={features(counts)} kinds={kinds} kind={kind} onKind={setKind}
            friendly={friendly} onFriendly={setFriendly} leftOut={offKind}
          />
        </section>

        <section id="pista" className="grupo" aria-labelledby="titulo-pista">
          <h2 id="titulo-pista" className="text-hora">Pista</h2>
          {choice.opens && !noDay && <p>{choice.opens} Apunta la pista después, en la ficha del partido.</p>}
          {noDay && <p>Elige antes el día.</p>}
          {!choice.opens && !noDay && (
            <Choice
              name="tiene-pista" legend="¿Tienes ya la pista?" columns={2} value={hasCourt ? 'si' : 'no'} onChange={(v) => setHasCourt(v === 'si')}
              options={[{ value: 'no', label: 'Todavía no' }, { value: 'si', label: 'Sí' }]}
            />
          )}
          {wantsCourt && (
            <Choice
              name="pista" legend="Número de pista" columns={4} value={court ? String(court) : null} onChange={(v) => setCourt(Number(v))} error={missingCourt}
              options={COURTS.map((n) => ({ value: String(n), label: `Pista ${n}`, disabled: hour?.courts.includes(n) }))}
            />
          )}
        </section>
      </div>

      <Review
        day={noDay ? null : day} hours={hour ? `${hour.time} - ${plusMinutes(hour.time, MATCH_MINUTES)}` : null} missing={tried} opens={noDay ? null : choice.opens} features={features(counts)} court={wantsCourt ? court : null} mixed={mixed}
        who={[open ? 'Partido abierto' : 'Partido privado', ...(open ? [rangeText(span)] : [])]}
        seats={SEATS.map((s) => (s === mySeat ? me : null))}
        invited={invited.length > 0 ? `Invitas a ${joinNames(invited.map((c) => c.name))}` : null}
        leftOut={leftOut.length > 0 ? `Sin invitar, porque no ${leftOut.length > 1 ? 'encajan' : 'encaja'}: ${joinNames(leftOut.map((c) => c.name))}` : null}
        leaves={choice.busy ? null : choice.leaves} error={error} disabled={pending || choice.busy || choice.hours.length === 0} button={pending ? 'Creando…' : button}
      />
    </form>
  );
}
