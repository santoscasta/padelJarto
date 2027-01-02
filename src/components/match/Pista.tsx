import type { ReactNode } from 'react';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { seatGender, type Seat } from '@/lib/domain/match';
import { cn } from '@/lib/utils/cn';
import { keepInitial } from '@/lib/view/text';
import { levelText, spokenPairs, type FaceView, type SeatView } from '@/lib/view/match-view';

export function Face({ face, className }: { face: FaceView; className?: string }) {
  return (
    <span className={cn('plaza-cara', className)} aria-hidden="true">
      {/* Imagen propia, ya a su tamaño y privada: el optimizador no puede leerla. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {face.photo ? <img src={face.photo} alt="" width={56} height={56} loading="lazy" /> : face.initials}
    </span>
  );
}

/** Una palabra más larga que esto no cabe en media pista a 320 px: se queda en nombre e inicial. */
const LONGEST_WORD = 13;
const fitName = ({ name, short }: FaceView): string =>
  keepInitial(short && name.split(/[\s-]/).some((w) => w.length > LONGEST_WORD) ? short : name);

export type FreeSeat = Readonly<{ href?: string; onPick?: () => void; label: string; chosen?: boolean }>;
type Props = {
  seats: ReadonlyArray<SeatView | null>;
  big?: boolean;
  /** Qué hace una plaza libre; si no devuelve nada, se dibuja cerrada. */
  free?: (seat: Seat) => FreeSeat | null;
  /** Qué hace una plaza ocupada, si se puede elegir. */
  taken?: (seat: Seat) => FreeSeat | null;
  linkPlayers?: boolean;
  justJoined?: boolean;
  /** Las plazas libres dicen para quién son. */
  mixed?: boolean;
  /** En un cruce, quién falta por contestar en cada plaza. */
  expected?: ReadonlyArray<string | null>;
};

function Taken({ seat, linked, fresh, action }: { seat: SeatView; linked: boolean; fresh: boolean; action: FreeSeat | null }) {
  const className = cn('plaza', seat.isMe && 'plaza-mia', seat.isMe && fresh && 'plaza-nueva', action && 'relative z-10', action?.chosen && 'plaza-elegida');
  const inside: ReactNode = (
    <>
      <Face face={seat} />
      <span className="plaza-texto">
        <span className="plaza-nombre">{seat.isMe ? 'Tú' : fitName(seat)}</span>
        <span className="cifras">{levelText(seat)}</span>
      </span>
    </>
  );
  if (action) return <button type="button" data-plaza={seat.seat} onClick={action.onPick} className={className} aria-pressed={action.chosen ?? false} aria-label={action.label}>{inside}</button>;
  if (!linked || !seat.id) return <div className={className} aria-hidden="true">{inside}</div>;
  const href = seat.isMe ? '/app/perfil' : `/app/socios/${seat.id}`;
  return <Link href={href} className={className} aria-label={seat.isMe ? 'Tú, ver mi perfil' : `Ver perfil de ${seat.name}`}>{inside}</Link>;
}

/** El nombre accesible empieza por lo que se ve, para que «pulsa Libre» funcione por voz. */
const spokenAs = (shown: string, label: string): string => `${shown}, ${label[0].toLowerCase()}${label.slice(1)}`;

function Free({ action, name, who }: { action: FreeSeat | null; name: string; who: string | null }) {
  const shown = action?.chosen ? 'Elegida' : name;
  const inside = (
    <>
      <span className="plaza-cara" aria-hidden="true">{action && <Plus size={22} strokeWidth={2.5} />}</span>
      <span className="plaza-texto" aria-hidden="true"><span className="plaza-nombre">{who ?? shown}</span>{who && <span className="text-menor">Sin contestar</span>}</span>
    </>
  );
  if (!action) return <div className="plaza plaza-cerrada" aria-hidden="true">{inside}</div>;
  const className = cn('plaza plaza-libre relative z-10', action.chosen && 'plaza-elegida');
  if (action.href) return <Link href={action.href} className={className} aria-label={spokenAs(shown, action.label)}>{inside}</Link>;
  return <button type="button" onClick={action.onPick} className={className} aria-label={spokenAs(shown, action.label)}>{inside}</button>;
}

export function Pista({ seats, big = false, free, taken, linkPlayers = false, justJoined = false, mixed = false, expected = [] }: Props) {
  return (
    <div className="pista-hueco">
      <ul className="sr-only">{spokenPairs(seats, mixed, expected).map((text) => <li key={text}>{text}</li>)}</ul>
      <div className={cn('pista', big && 'pista-grande')}>
        {([[1, 2], [3, 4]] as const).map((side) => (
          <div key={side[0]} className="pista-lado">
            {side.map((n) => {
              const seat = seats[n - 1];
              return seat
                ? <Taken key={n} seat={seat} linked={linkPlayers} fresh={justJoined} action={taken?.(n) ?? null} />
                : <Free key={n} who={expected[n - 1] ?? null} action={free?.(n) ?? null} name={mixed ? (seatGender(n) === 'mujer' ? 'Mujer' : 'Hombre') : 'Libre'} />;
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

export function freeSeatLabel(seats: ReadonlyArray<SeatView | null>, seat: Seat, verb = 'Unirme en'): string {
  const partner = seats[([2, 1, 4, 3] as const)[seat - 1] - 1];
  const who = partner ? `, de pareja con ${partner.isMe ? 'ti' : partner.name.replace(/\.$/, '')}` : '';
  return `${verb} la plaza ${seat}${who}`;
}
