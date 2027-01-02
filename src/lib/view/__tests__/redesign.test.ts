import { describe, expect, it } from 'vitest';
import { FOUR, match } from '@/lib/domain/__tests__/helpers';
import { ALL_SLOTS, slotsSummary } from '@/lib/domain/availability';
import { eloOf } from '@/lib/domain/level';
import { monthSpans, nearName } from '../calendar';
import { createHref, dayToCreate, rememberDay } from '../create-day';
import { countText, dayState, firstMark, spokenCount } from '../day-state';
import { matchView } from '../match-view';
import { lostOf, nextBand, provisionalLeft, trendOf } from '../progress';

const SATURDAY = '2027-01-02';

describe('crear conserva el día elegido', () => {
  it('en Partidos manda la dirección, y fuera se recuerda el último', () => {
    expect(rememberDay('/app', SATURDAY, null)).toBe(SATURDAY);
    expect(rememberDay('/app/partidos/abc', null, SATURDAY)).toBe(SATURDAY);
    expect(rememberDay('/app', null, SATURDAY)).toBeNull();
    expect(rememberDay('/app', '2027-02-31', SATURDAY)).toBeNull();
  });
  it('lo lleva en el enlace', () => {
    expect(createHref(SATURDAY)).toBe('/app/partidos/nuevo?dia=2027-01-02');
    expect(createHref(null)).toBe('/app/partidos/nuevo');
  });

  const days = [
    { day: '2026-12-30', busy: false, hours: [] }, { day: '2026-12-31', busy: true, hours: ['09:00'] },
    { day: '2027-01-01', busy: false, hours: ['09:00'] }, { day: SATURDAY, busy: false, hours: ['09:00'] },
  ];
  it('abre el formulario en el día pedido, aunque ya juegue ese día', () => {
    expect(dayToCreate(days, SATURDAY)).toEqual({ day: SATURDAY, gone: null });
    expect(dayToCreate(days, '2026-12-31')).toEqual({ day: '2026-12-31', gone: null });
  });
  it('sin día, propone el primero en el que se puede jugar', () => {
    expect(dayToCreate(days, undefined)).toEqual({ day: '2027-01-01', gone: null });
  });
  it('si el día ya no vale, lo dice', () => {
    expect(dayToCreate(days, '2026-12-20')).toEqual({ day: '2027-01-01', gone: '2026-12-20' });
    expect(dayToCreate(days, 'mañana')).toEqual({ day: '2027-01-01', gone: null });
  });
});

describe('estado de un día', () => {
  it.each([
    [[], 0, 'vacio'],
    [[{ full: false, canWait: false }], 1, 'lista'],
    [[{ full: false, canWait: false }, { full: true, canWait: true }], 0, 'no-encajan'],
    [[{ full: true, canWait: false }], 0, 'no-encajan'],
    [[{ full: true, canWait: false }, { full: true, canWait: true }], 0, 'completos'],
  ] as const)('%j con %i a la vista: %s', (all, shown, state) => {
    expect(dayState(all, shown)).toBe(state);
  });
  it('cuenta en palabras', () => {
    expect([0, 1, 4].map(countText)).toEqual(['Sin partidos', '1 partido', '4 partidos']);
    expect([spokenCount(0, 0), spokenCount(0, 1), spokenCount(1, 2), spokenCount(2, 2)]).toEqual(['sin partidos', 'ninguno para ti de 1', 'un partido para ti de 2', '2 partidos']);
  });
  it('si el día tiene varias cosas, avisa de la que pide respuesta', () => {
    expect([firstMark(['espera', 'plaza']), firstMark(['juegas', 'espera']), firstMark([])]).toEqual(['plaza', 'juegas', null]);
  });
});

describe('calendario', () => {
  it('rotula cada mes sobre sus días y lo abrevia si no cabe', () => {
    expect(monthSpans(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03'])).toEqual([
      { key: '2026-12', name: 'Dic', from: 1, length: 2 }, { key: '2027-01', name: 'Enero', from: 3, length: 3 },
    ]);
  });
  it('nombra hoy y mañana', () => {
    expect(['2026-12-30', '2026-12-31', '2027-01-01'].map((d) => nearName(d, '2026-12-30'))).toEqual(['Hoy', 'Mañana', null]);
  });
});

describe('disponibilidad en frases', () => {
  it('agrupa los días de cada franja', () => {
    expect(slotsSummary(['5-manana', '3-noche', '1-noche'])).toBe('Sábado por la mañana. Martes y jueves por la noche.');
  });
  it('resume los extremos', () => {
    expect(slotsSummary([])).toBe('No has marcado ninguna franja.');
    expect(slotsSummary(ALL_SLOTS)).toBe('Cualquier día, a cualquier hora.');
    expect(slotsSummary(ALL_SLOTS.filter((s) => s.endsWith('tarde')))).toBe('Todos los días por la tarde.');
  });
});

describe('perfil deportivo', () => {
  it('dice el siguiente escalón y cuánto falta', () => {
    expect(nextBand(eloOf(40))).toEqual({ name: 'Avanzado', from: '5,0', left: '0,95' });
    expect(nextBand(eloOf(65))).toBeNull();
  });
  it('cuenta los partidos que faltan para un nivel estable', () => {
    expect([0, 6, 10, 30].map(provisionalLeft)).toEqual([10, 4, 0, 0]);
  });
  it('dibuja la evolución del más antiguo al más reciente', () => {
    const trend = trendOf([{ before: 1400, after: 1420 }, { before: 1380, after: 1400 }]);
    expect(trend?.points).toEqual([{ x: 0, y: 100 }, { x: 50, y: expect.closeTo(50) }, { x: 100, y: 0 }]);
    expect(trend?.text).toBe('De 3,90 a 4,10 en los últimos 2 cambios');
    expect(trendOf([{ before: 1400, after: 1420 }])).toBeNull();
  });
  it('no enseña las derrotas con pocos partidos', () => {
    expect(lostOf({ rated: 2, won: 2 })).toBeNull();
    expect(lostOf({ rated: 10, won: 6 })).toBe(4);
  });
});

describe('la tarjeta separa plazas y pista', () => {
  const booked = { state: 'reservada' as const, number: 3, holderId: 'a' };
  const view = (m: ReturnType<typeof match>) => { const v = matchView(m, new Map(), 'z'); return [v.tag.text, v.court?.text]; };
  it('dice cuántos faltan y cómo va la pista', () => {
    expect(view(match(['a', 'b', 'c']))).toEqual(['Falta 1 jugador', 'Falta pista']);
    expect(view(match([...FOUR], { court: booked }))).toEqual(['Partido confirmado', 'Pista 3 reservada']);
    expect(view(match(['a'], { court: { state: 'no_conseguida', number: null, holderId: null } }))).toEqual(['Faltan 3 jugadores', 'No hay pista']);
  });
  it('una vez jugado, la pista ya no importa', () => {
    expect(view(match([...FOUR], { status: 'cancelado' }))).toEqual(['Cancelado', undefined]);
  });
});

describe('una fecha propuesta no es un partido con plazas libres', () => {
  const fixture = { competitionId: 'c', fixtureId: 'f', title: 'Liga', decisive: false, teams: { a: ['a', 'b'] as const, b: ['c', 'd'] as const } };
  it('cada hueco es de quien falta por contestar', () => {
    const v = matchView(match(['a'], { fixture, visibility: 'privado', players: [{ memberId: 'b', seat: 1, joinedAt: 0 }, { memberId: 'c', seat: 4, joinedAt: 0 }] }), new Map(), 'b');
    expect(v.tag.text).toBe('Faltan 2 respuestas');
    expect(v.expected.map(Boolean)).toEqual([false, true, true, false]);
  });
  it('un partido normal no espera a nadie en concreto', () => {
    expect(matchView(match(['a']), new Map(), 'a').expected).toEqual([null, null, null, null]);
  });
});
