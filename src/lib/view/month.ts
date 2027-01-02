/** El mes de quien mira: hechos que se pueden comprobar en resultados confirmados. Nada de esto se compara con otros. */
import type { Match } from '@/lib/domain/match';
import { dayOf, monthOf } from '@/lib/domain/time';
import type { Member } from '@/lib/store/types';
import { shortName } from '@/lib/service/deps';

export type Often = Readonly<{ id: string; times: number }>;
export type MonthView = Readonly<{ month: string; facts: ReadonlyArray<string>; often: ReadonlyArray<Readonly<{ name: string; times: string }>> }>;

/** Con quién hizo pareja, según el resultado confirmado. */
const partnerIn = (m: Match, me: string): string | null => {
  if (m.status !== 'cerrado' || !m.final) return null;
  const pair = [m.final.teams.a, m.final.teams.b].find((t) => t.includes(me));
  return pair?.find((id) => id !== me) ?? null;
};
/** Sus parejas, de la más repetida a la menos. */
export function partnersOf(matches: ReadonlyArray<Match>, me: string): ReadonlyArray<Often> {
  const ids = matches.flatMap((m) => partnerIn(m, me) ?? []);
  return [...new Set(ids)].map((id) => ({ id, times: ids.filter((x) => x === id).length })).toSorted((a, b) => b.times - a.times);
}

const WORDS = ['', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez'];
const word = (n: number): string => WORDS[n] ?? String(n);

export function monthView(matches: ReadonlyArray<Match>, me: string, now: number, often: ReadonlyArray<Often>, people: ReadonlyArray<Member>): MonthView {
  const today = dayOf(now);
  const played = matches.filter((m) => m.status === 'cerrado' && m.day.slice(0, 7) === today.slice(0, 7));
  const partners = partnersOf(played, me).length;
  const organized = played.filter((m) => m.organizerId === me && !m.fixture).length;
  return {
    month: monthOf(today),
    facts: [
      partners > 1 ? `Has jugado con ${word(partners)} parejas distintas este mes.` : null,
      organized > 0 ? `Has organizado ${organized === 1 ? 'un partido que se ha jugado' : `${organized} partidos que se han jugado`}.` : null,
    ].filter((f) => f !== null),
    // Quien ya no es socio no sale con nombre.
    often: often.flatMap(({ id, times }) => {
      const p = people.find((x) => x.id === id && x.status === 'aprobado');
      return p && times > 1 ? [{ name: shortName(p), times: `${times} partidos` }] : [];
    }),
  };
}
