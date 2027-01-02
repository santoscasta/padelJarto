'use client';
import { useState } from 'react';
import * as act from '@/app/actions/matches';
import { SocialSheets, type SocialSheet } from './SocialSheets';
import { Choice } from '@/components/ui/Choice';
import { Confirm } from '@/components/ui/Confirm';
import type { RangeKind } from '@/lib/domain/level';
import type { SameKind } from '@/lib/domain/commands';
import { COURTS, type MatchKind, type Seat } from '@/lib/domain/match';
import { kindOptions, rangeOptions, sameKindOptions } from '../nuevo/options';
import { BackFromClub, BookingSheet } from './BookingSheet';
import { JoinSheet } from './JoinSheet';
import { PositionsSheet } from './PositionsSheet';
import { holderText } from './CourtBlock';
import type { MatchDetail } from './detail';

export type SheetName = SocialSheet
  | 'unirse' | 'baja' | 'cancelar' | 'hora' | 'posiciones' | 'condiciones' | 'abrir' | 'reservar' | 'vuelta' | 'pista' | 'sin-pista' | 'quitar-pista' | 'admin-quitar' | 'admin-cancelar';
type Props = { detail: MatchDetail; sheet: SheetName | null; seat: Seat; onSeat: (s: Seat) => void; onOpen: (s: SheetName) => void; onClose: () => void };

const holderNote = (d: MatchDetail) =>
  d.court.state === 'reservada' && <p>La reserva sigue {holderText(d)} Se anula por teléfono hasta 8 horas antes.</p>;

type SheetProps = { detail: MatchDetail; open: boolean; onClose: () => void };

function CourtSheet({ detail: d, ...sheet }: SheetProps) {
  const players = d.view.seats.flatMap((s) => s ?? []);
  const [picked, setPicked] = useState<{ court?: string; holder?: string }>({});
  const court = picked.court ?? (d.court.number ? String(d.court.number) : null);
  const holder = picked.holder ?? d.court.holderId ?? players.find((p) => p.isMe)?.memberId ?? null;
  return (
    <Confirm {...sheet} onClose={() => { setPicked({}); sheet.onClose(); }} title="Apuntar la pista" yes="Guardar pista" no="Ahora no" disabled={!court || !holder} action={() => act.setCourt(d.view.id, Number(court), holder ?? '')}>
      <Choice
        name="numero" legend="¿Qué pista os ha tocado?" columns={4} value={court} onChange={(v) => setPicked((p) => ({ ...p, court: v }))}
        options={COURTS.map((n) => ({ value: String(n), label: <span className="cifras">{n}</span> }))}
      />
      {d.otherCourts.length > 0 && <p className="text-menor">Ya apuntadas en otro partido a esta hora: {d.otherCourts.join(', ')}.</p>}
      <Choice
        name="titular" legend="¿A nombre de quién está?" value={holder} onChange={(v) => setPicked((p) => ({ ...p, holder: v }))}
        options={players.map((p) => ({ value: p.memberId, label: p.isMe ? 'Tú' : p.name }))}
      />
    </Confirm>
  );
}

function TimeSheet({ detail: d, ...sheet }: SheetProps) {
  const [time, setTime] = useState<string | null>(null);
  return (
    <Confirm {...sheet} onClose={() => { setTime(null); sheet.onClose(); }} title="Cambiar la hora" about={d.about} yes="Cambiar la hora" no="Dejarla como está" disabled={!time} action={() => act.changeTime(d.view.id, time ?? '')}>
      {d.hours.length === 0 ? <p>No quedan más horas ese día.</p> : (
        <>
          <p>Avisaremos a los demás. Conservan su plaza y, si no les viene bien, pueden darse de baja.</p>
          <Choice
            name="nueva-hora" legend="Nueva hora" hideLegend columns={4} value={time} onChange={setTime}
            options={d.hours.map((h) => ({ value: h, label: <span className="cifras">{h}</span> }))}
          />
        </>
      )}
    </Confirm>
  );
}

type Conditions = NonNullable<MatchDetail['conditions']>;

function ConditionsSheet({ detail: d, elo, current, ...sheet }: SheetProps & { elo: number; current: Conditions }) {
  const [edited, setEdited] = useState<Partial<Conditions>>({});
  const next = { ...current, ...edited };
  const kinds = kindOptions(d.gender);
  const isSame = next.range === current.range && next.kind === current.kind && next.friendly === current.friendly;
  const close = () => { setEdited({}); sheet.onClose(); };
  return (
    <Confirm
      {...sheet} onClose={close} title="Cambiar las condiciones" yes="Guardar cambios" no="Dejarlo como está" disabled={isSame}
      action={() => act.editConditions(d.view.id, { range: edited.range ?? null, kind: edited.kind ?? null, friendly: next.friendly })}
    >
      <p>Quien ya está en el partido conserva su plaza. Lo nuevo vale para quien se una después.</p>
      {current.open && (
        <>
          {next.range === null && <p className="text-menor">Ahora: {d.view.range}.</p>}
          <Choice<RangeKind> name="cond-nivel" legend="Nivel" value={next.range} onChange={(range) => setEdited((e) => ({ ...e, range }))} options={rangeOptions(elo)} />
          {kinds.length > 1 && <Choice<MatchKind> name="cond-tipo" legend="Quién juega" columns={kinds.length === 3 ? 3 : 2} value={next.kind} onChange={(kind) => setEdited((e) => ({ ...e, kind }))} options={kinds} />}
        </>
      )}
      <Choice
        name="cond-cuenta" legend="¿Puntuable o amistoso?" columns={2} value={next.friendly ? 'no' : 'si'} onChange={(v) => setEdited((e) => ({ ...e, friendly: v === 'no' }))}
        options={[{ value: 'si', label: 'Puntuable' }, { value: 'no', label: 'Amistoso' }]}
      />
    </Confirm>
  );
}

function OpenSheet({ detail: d, elo, ...sheet }: SheetProps & { elo: number }) {
  const [range, setRange] = useState<RangeKind>('parecido');
  const [kind, setKind] = useState<SameKind>('todos');
  const kinds = sameKindOptions(d.gender);
  return (
    <Confirm {...sheet} title="Abrir a todos los socios" yes="Abrir partido" no="Dejarlo privado" action={() => act.openToAll(d.view.id, range, kind)}>
      <Choice<RangeKind> name="rango" legend="Nivel" value={range} onChange={setRange} options={rangeOptions(elo)} />
      {kinds.length > 1 && <Choice<SameKind> name="tipo" legend="Tipo" columns={2} value={kind} onChange={setKind} options={kinds} />}
      <p>Lo verán todos los socios. No podrás volver a hacerlo privado.</p>
    </Confirm>
  );
}

function RemoveSheet({ detail: d, ...sheet }: SheetProps) {
  const [target, setTarget] = useState<string | null>(null);
  return (
    <Confirm
      {...sheet} onClose={() => { setTarget(null); sheet.onClose(); }} title="Quitar jugador" about={d.about} yes="Quitar jugador" no="No quitar a nadie" danger disabled={!target}
      reasonHint="Lo leerá la persona." action={(reason) => act.adminRemove(d.view.id, target ?? '', reason)}
    >
      <p>Su plaza quedará libre y avisaremos a los demás.</p>
      <Choice
        name="quien" legend="¿A quién?" value={target} onChange={setTarget}
        options={d.view.seats.flatMap((s) => (s ? [{ value: s.memberId, label: s.isMe ? 'Tú' : s.name }] : []))}
      />
    </Confirm>
  );
}

export function MatchSheets({ detail: d, sheet, seat, onSeat, onOpen, onClose }: Props) {
  const on = (name: SheetName) => ({ open: sheet === name, onClose });
  const { id } = d.view;
  return (
    <>
      <JoinSheet detail={d} seat={seat} onSeat={onSeat} {...on('unirse')} />
      <SocialSheets detail={d} sheet={sheet} onClose={onClose} />
      <BookingSheet detail={d} {...on('reservar')} onLeave={() => onOpen('vuelta')} />
      <BackFromClub {...on('vuelta')} onOpen={onOpen} />
      <CourtSheet detail={d} {...on('pista')} />
      <TimeSheet detail={d} {...on('hora')} />
      {d.canArrange && <PositionsSheet detail={d} {...on('posiciones')} />}
      {d.elo !== null && d.conditions && <ConditionsSheet detail={d} elo={d.elo} current={d.conditions} {...on('condiciones')} />}
      {d.elo !== null && <OpenSheet detail={d} elo={d.elo} {...on('abrir')} />}
      {d.isAdmin && <RemoveSheet detail={d} {...on('admin-quitar')} />}
      <Confirm {...on('sin-pista')} title="¿No hay pista?" about={d.about} yes="No hay pista" no="Seguir buscando" action={() => act.noCourt(id)}>
        <p>Avisaremos a los demás. El organizador podrá cambiar la hora o cancelar. Si consigues una después, apúntala.</p>
      </Confirm>
      <Confirm {...on('quitar-pista')} title="¿Quitas la pista?" about={d.about} yes="Quitar pista" no="Dejarla" danger action={() => act.clearCourt(id)}>
        <p>Avisaremos a los demás de que el partido vuelve a estar sin pista.</p>
        {holderNote(d)}
      </Confirm>
      <Confirm {...on('baja')} title="¿Te das de baja?" about={d.about} yes="Darme de baja" no="Seguir en el partido" danger action={() => act.leaveMatch(id)}>
        <p>{d.fixture ? 'Se cancela esta fecha para los cuatro y tendréis que buscar otra.' : 'Avisaremos a los demás y tu plaza quedará libre.'}</p>
        {d.court.holderIsMe && <p>La reserva está a tu nombre: habla con ellos o anúlala por teléfono hasta 8 horas antes.</p>}
      </Confirm>
      <Confirm
        {...on('cancelar')} title={d.fixture ? '¿Cancelas esta fecha?' : '¿Cancelas el partido?'} about={d.about} yes={d.fixture ? 'Cancelar fecha' : 'Cancelar partido'}
        no="No cancelar" danger action={() => act.cancelMatch(id)}
      >
        <p>{d.fixture ? 'Avisaremos a los demás y tendréis que buscar otra fecha.' : 'Avisaremos a los demás. No se puede deshacer.'}</p>
        {holderNote(d)}
      </Confirm>
      <Confirm
        {...on('admin-cancelar')} title="¿Cancelas el partido?" about={d.about} yes="Cancelar partido" no="No cancelar" danger
        reasonHint="Lo leerán los jugadores." action={(reason) => act.adminCancel(id, reason)}
      >
        <p>Avisaremos a los jugadores. No se puede deshacer.</p>
        {holderNote(d)}
      </Confirm>
    </>
  );
}
