/** Lo que enseña el enlace de un partido antes de abrirlo. Lo ve cualquiera que lo reciba: de quienes juegan solo dice las iniciales y el nivel. */
import { freeSeats, seatGender, type Match, type Seat, type StatusTag } from '@/lib/domain/match';
import { dayShort, startOf } from '@/lib/domain/time';
import { isKept, seatsFor } from '@/lib/domain/waitlist';
import { levelText, matchView, type People } from './match-view';

/** `text`: el nivel de quien la ocupa, o lo que se lee en la plaza vacía. */
export type PreviewSeat = Readonly<{ state: 'ocupada' | 'libre' | 'guardada'; text: string; initials?: string }>;
export type Preview = Readonly<{
  title: string; details: ReadonlyArray<string>; day: string; time: string; end: string; tag: StatusTag;
  seats: ReadonlyArray<PreviewSeat>;
}>;

const capital = (text: string): string => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

/** Las plazas en las que puede entrar cualquiera. Las demás vacías se le guardan a alguien. */
function openSeats(m: Match): ReadonlyArray<Seat> {
  const groups = m.kind === 'mixto' ? (['mujer', 'hombre'] as const) : [undefined];
  return groups.flatMap((gender) => freeSeats(m)
    .filter((s) => (!gender || seatGender(s) === gender) && !isKept(m, s, ''))
    .slice(0, Math.max(0, seatsFor(m, '', gender))));
}

export function previewOf(m: Match, people: People, now: number): Preview | null {
  // De uno privado, el enlace no cuenta nada hasta entrar.
  if (m.status !== 'programado' || m.visibility === 'privado' || m.fixture || now >= startOf(m)) return null;
  const v = matchView(m, people, '');
  const day = capital(dayShort(m.day));
  const open = openSeats(m);
  const empty = (n: Seat): PreviewSeat => {
    if (!open.includes(n)) return { state: 'guardada', text: 'Guardada' };
    if (!v.mixed) return { state: 'libre', text: 'Libre' };
    return { state: 'libre', text: seatGender(n) === 'mujer' ? 'Mujer' : 'Hombre' };
  };
  return {
    title: `${day} a las ${v.time} · ${v.tag.text}`,
    details: [v.range, v.kind === 'Todos' ? null : v.kind, v.friendly ? 'Amistoso' : 'Puntuable', v.court?.text].filter((d): d is string => Boolean(d)),
    day, time: v.time, end: v.end, tag: v.tag,
    seats: v.seats.map((s, i) => (s ? { state: 'ocupada', text: levelText(s), initials: s.initials } : empty((i + 1) as Seat))),
  };
}
