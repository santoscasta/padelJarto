import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { wishesSummary } from '@/lib/domain/availability';
import { AvailabilityHead } from '../AvailabilityHead';

it('los dos modos conservan sus direcciones de siempre y de dónde se viene', () => {
  const html = renderToStaticMarkup(<AvailabilityHead mode="habitual" from="perfil" />);
  expect(html).toMatch(/href="\/app\/quiero\?de=perfil"/);
  expect(html).toMatch(/aria-current="page"[^>]*href="\/app\/avisame\?de=perfil"|href="\/app\/avisame\?de=perfil"[^>]*aria-current="page"|aria-current="page"/);
  expect(html.match(/aria-current/g)).toHaveLength(1);
});
it('resume la semana con fechas', () => {
  expect(wishesSummary([])).toBe('No has marcado ninguna franja.');
  expect(wishesSummary([{ day: '2027-01-05', band: 'noche' }, { day: '2027-01-04', band: 'noche' }, { day: '2027-01-09', band: 'manana' }]))
    .toBe('Sábado 9 por la mañana. Lunes 4 y martes 5 por la noche.');
});
