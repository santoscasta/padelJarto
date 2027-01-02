import { expect, it } from 'vitest';
import { wishText } from '../wish-text';

const wish = { day: '2027-01-05', band: 'noche', people: 0, hours: [], playing: false } as const;
it('dice cuánta gente hay sin nombrar a nadie', () => {
  expect(wishText(wish)).toBe('Aún no sois cuatro. Te avisamos en cuanto haya gente.');
  expect(wishText({ ...wish, people: 5, hours: ['19:30'] })).toBe('Hay 5 personas más de tu nivel. Al proponerlo, guardamos plaza a tres.');
});
it('explica por qué no se puede proponer', () => {
  expect(wishText({ ...wish, playing: true })).toBe('Ya tienes un partido ese día.');
  expect(wishText({ ...wish, people: 4 })).toBe('Hay gente, pero no queda ninguna hora a la que proponerlo.');
});
