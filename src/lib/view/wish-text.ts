import type { WishView } from '@/lib/service/wishes';

/** Estado de un día marcado. Nunca dice quién es la otra gente, ni cuánta mientras no llegue a cuatro. */
export function wishText({ people, hours, playing }: WishView): string {
  if (playing) return 'Ya tienes un partido ese día.';
  if (people === 0) return 'Aún no sois cuatro. Te avisamos en cuanto haya gente.';
  return hours.length === 0
    ? 'Hay gente, pero no queda ninguna hora a la que proponerlo.'
    : `Hay ${people} personas más de tu nivel. Al proponerlo, guardamos plaza a tres.`;
}
