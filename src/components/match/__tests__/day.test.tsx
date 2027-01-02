import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { FOUR, match } from '@/lib/domain/__tests__/helpers';
import { matchView } from '@/lib/view/match-view';
import { DayEmpty } from '../DayEmpty';
import { MatchCard, type CardAction } from '../MatchCard';

const SATURDAY = '2027-01-02';
const empty = (state: 'vacio' | 'no-encajan' | 'completos', total: number, isToday = false) => renderToStaticMarkup(
  <DayEmpty state={state} day={SATURDAY} isToday={isToday} total={total} allHref="/app?todos=1" reasons="2 son de otro nivel y 1 está completo." alerts="Avísame" later={{ text: 'Ver los 3 partidos del martes 5', href: '/app?dia=2027-01-05' }} />,
);

describe('días sin partidos que enseñar', () => {
  it('sin partidos: crear ese mismo día, avisar y saltar al próximo', () => {
    const html = empty('vacio', 0);
    expect(html).toContain('No hay partidos abiertos');
    expect(html).toContain('href="/app/partidos/nuevo?dia=2027-01-02"');
    expect(html).toContain('Crear partido para el sábado');
    expect(html).toContain('href="/app/avisame"');
    expect(html).toContain('href="/app?dia=2027-01-05"');
    expect(html).toContain('Ver los 3 partidos del martes 5');
    expect(empty('vacio', 0, true)).toContain('Crear partido para hoy');
  });
  it('si no encajan, deja verlos todos', () => {
    expect(empty('no-encajan', 3)).toContain('0 para ti\u00a0· 3\u00a0en\u00a0total');
    expect(empty('no-encajan', 1)).toContain('Ver el partido');
    expect(empty('no-encajan', 3)).toContain('2 son de otro nivel y 1 está completo.');
    expect(empty('no-encajan', 3)).toContain('>Ver los 3<');
    expect(empty('no-encajan', 3)).toContain('href="/app?todos=1"');
  });
  it('si están completos, lo primero es la lista de espera', () => {
    const html = empty('completos', 2);
    expect(html.indexOf('Ver listas de espera')).toBeLessThan(html.indexOf('Crear partido para el sábado'));
  });
});

describe('tarjeta de partido', () => {
  const card = (action: CardAction, players: ReadonlyArray<string> = ['a', 'b', 'c']) =>
    renderToStaticMarkup(<MatchCard match={matchView(match([...players]), new Map(), 'z')} action={action} />);
  it('unirse lleva a la primera plaza libre', () => {
    expect(card('unirse')).toMatch(/href="[^"]*\?plaza=4"[^>]*>Unirme</);
  });
  it('sin acción no ofrece unirse', () => {
    expect(card(null)).not.toContain('Unirme');
    expect(card('esperar', FOUR)).toContain('Lista de espera');
  });
  it('una plaza ofrecida dice hasta cuándo y se responde de un toque, sin hablar de espera', () => {
    const html = renderToStaticMarkup(
      <MatchCard match={matchView(match(['a', 'b', 'c']), new Map(), 'z')} action="responder" note={{ text: 'Tienes plaza', detail: 'Responde hoy antes de las 14:08' }} />,
    );
    expect(html).toContain('Falta 1');
    expect(html).toContain('Tienes plaza');
    expect(html).toContain('Responde hoy antes de las 14:08');
    expect(html).toMatch(/href="[^"]*\?tarea=responder"[^>]*>Responder</);
    expect(html).not.toContain('espera');
  });
  it('quien espera lo lee una sola vez', () => {
    const html = renderToStaticMarkup(
      <MatchCard match={matchView(match([...FOUR]), new Map(), 'z')} action={null} note={{ text: 'Posición 1 en la lista de espera', detail: null }} />,
    );
    expect(html.match(/espera/g)).toHaveLength(1);
  });
});
