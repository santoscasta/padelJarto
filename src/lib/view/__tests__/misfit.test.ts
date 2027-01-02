import { expect, it } from 'vitest';
import { at, FOUR, match } from '@/lib/domain/__tests__/helpers';
import { SEATS, seatFits } from '@/lib/domain/match';
import { misfitOf, misfitText } from '../day-state';

const who = { id: 'z', elo: 1300, level: 35, gender: 'mujer' as const };
it('da la razón de verdad de cada partido', () => {
  expect(misfitOf(match(['a'], { range: { min: 50, max: 60 } }), who)).toBe('nivel');
  expect(misfitOf(match(['a'], { kind: 'masculino' }), who)).toBe('tipo');
  expect(misfitOf(match([...FOUR], { range: { min: 10, max: 70 } }), who)).toBe('completo');
  const until = at('2026-12-25', '13:00');
  expect(misfitOf(match(['a', 'b', 'c'], { range: { min: 10, max: 70 }, waiting: [{ memberId: 'x', since: 0, until }] }), who)).toBe('guardada');
});
it('en un mixto sin sitio para mujeres no dice que la plaza esté guardada', () => {
  const women = SEATS.filter((s) => seatFits('mixto', s, 'mujer'));
  const mixed = match(['a', 'b'], { kind: 'mixto', range: { min: 10, max: 70 } });
  const taken = { ...mixed, players: mixed.players.map((p, i) => ({ ...p, seat: women[i] })) };
  expect(misfitOf(taken, who)).toBe('cubierta');
});
it('las cuenta en una frase', () => {
  expect(misfitText(['nivel'])).toBe('Es de otro nivel.');
  expect(misfitText(['nivel', 'nivel', 'nivel'])).toBe('Son de otro nivel.');
  expect(misfitText(['completo', 'nivel', 'nivel'])).toBe('2 son de otro nivel y 1 está completo.');
});
