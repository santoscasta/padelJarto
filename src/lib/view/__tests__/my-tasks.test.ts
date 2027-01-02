import { describe, expect, it } from 'vitest';
import { at, FOUR, match, TEAMS, WIN } from '@/lib/domain/__tests__/helpers';
import type { Match } from '@/lib/domain/match';
import { hopesOf, isPending, myTasks, onDay, splitTasks, tasksText } from '../my-tasks';

const now = at('2026-12-25', '10:00');
const who = { id: 'a', elo: 1300, level: 35, gender: 'nd' as const };
const withId = (id: string, m: Match): Match => ({ ...m, id });
const wait = (until: number | null) => [{ memberId: 'a', since: now, until }];
const booking = withId('reserva', match(['a', 'b']));
const result = withId('resultado', match([...FOUR], { day: '2026-12-24', status: 'por_resultado' }));
const held = withId('plaza', match(['b', 'c', 'd'], { day: '2026-12-29', waiting: wait(at('2026-12-25', '13:00')) }));
const invited = withId('invitacion', match(['b'], { day: '2026-12-28', visibility: 'privado', invites: [{ memberId: 'a', by: 'b', at: now, answer: null, muted: false }] }));
const league = { id: 'f', href: '/app/partidos/f', text: 'Contesta a la fecha propuesta', title: 'Liga · lunes 28, 21:00', until: at('2026-12-28', '21:00'), answer: true, match: { day: '2026-12-28', time: '21:00', name: 'Liga' } };
const input = { mine: [result, booking], hopeful: [invited, held], excused: [], who, now, fixtures: [league] };

describe('lo que te toca, por lo que vence antes', () => {
  const tasks = myTasks(input);
  it('la plaza guardada va primero', () => {
    expect(tasks.map((t) => t.id)).toEqual(['plaza', 'reserva', 'invitacion', 'f', 'resultado']);
  });
  it('el plazo y el partido van en líneas distintas', () => {
    expect(tasks[0]).toMatchObject({ text: 'Tienes plaza', deadline: 'Responde hoy antes de las 13:00', detail: 'Partido del martes 29 de diciembre\u00a0·\u00a019:30', soon: true });
    expect(tasks[2]).toMatchObject({ text: 'Te invitan a un partido', deadline: null });
  });
  it('la reserva abre la ficha por la pista, y la respuesta, por la decisión', () => {
    expect(tasks[1].href).toBe('/app/partidos/reserva?tarea=pista');
    expect(tasks[0].href).toBe('/app/partidos/plaza?tarea=responder');
  });
  it('contestar a un resultado dice cuándo vence', () => {
    const proposed = withId('confirmar', match([...FOUR], { day: '2026-12-24', status: 'propuesto', proposal: { by: 'c', at: at('2026-12-24', '21:00'), teams: TEAMS, sets: WIN } }));
    expect(myTasks({ ...input, mine: [proposed], hopeful: [], fixtures: [] })[0]).toMatchObject({ text: 'Confirma el resultado', deadline: 'Responde mañana antes de las 21:00', answer: true });
  });
  it('no pide el resultado a quien ha dicho que alguien no vino', () => {
    expect(myTasks({ ...input, excused: ['resultado'] }).map((t) => t.id)).not.toContain('resultado');
  });
  it('quien solo espera no tiene nada que hacer', () => {
    const full = withId('llena', match(['b', 'c', 'd', 'e'], { day: '2026-12-29', waiting: wait(null) }));
    expect(myTasks({ ...input, mine: [], fixtures: [], hopeful: [full] })).toEqual([]);
    expect(hopesOf({ ...input, mine: [], hopeful: [full] })).toEqual([full]);
  });
});

describe('ninguna tarea se pierde ni se cuenta dos veces', () => {
  const tasks = myTasks(input);
  it('reparte en la del próximo partido, lo urgente y el resto', () => {
    const { own, first, rest } = splitTasks(tasks, 'reserva', now);
    expect([own?.id, first.map((t) => t.id), rest.map((t) => t.id)]).toEqual(['reserva', ['plaza'], ['invitacion', 'f', 'resultado']]);
  });
  it.each([[0, 0, 0], [1, 1, 0], [5, 2, 3]])('con %i tareas', (n, first, rest) => {
    const split = splitTasks(tasks.slice(0, n), null, now);
    expect([split.first.length, split.rest.length]).toEqual([first, rest]);
  });
  it('otro plazo inminente también queda a la vista', () => {
    const second = withId('otra', { ...held, waiting: wait(at('2026-12-25', '18:00')) });
    const all = myTasks({ ...input, hopeful: [held, second] });
    expect(splitTasks(all, null, now).first.map((t) => t.id)).toEqual(['plaza', 'otra', 'reserva']);
  });
  it('anuncia el total', () => {
    expect([tasksText(1), tasksText(7)]).toEqual(['Ver la tarea', 'Ver las 7 tareas']);
  });
});

describe('lo que solo ve la persona en su día', () => {
  it('invitaciones privadas y fechas propuestas, no lo que ya sale en la lista', () => {
    const rows = onDay(myTasks(input), '2026-12-28', []);
    expect(rows.map((r) => [r.day?.name, r.day?.time])).toEqual([['Invitación privada', '19:30'], ['Fecha propuesta, sin confirmar', '21:00']]);
    expect(rows.map((r) => r.day.mark)).toEqual(['invitan', 'fecha']);
    expect(onDay(myTasks(input), '2026-12-29', ['plaza'])).toEqual([]);
    // Una plaza para quien llegue antes en un privado: ni invitación ni plaza guardada.
    const open = withId('libre', match(['b', 'c', 'd'], { day: '2026-12-29', visibility: 'privado', waiting: wait(null) }));
    expect(onDay(myTasks({ ...input, hopeful: [open] }), '2026-12-29', []).map((r) => [r.day.mark, r.answer])).toEqual([['libre', false]]);
  });
});

describe('un aviso sabe si su tarea sigue viva', () => {
  const tasks = myTasks(input);
  it('por la dirección a la que lleva', () => {
    expect(isPending({ kind: 'turno', href: '/app/partidos/plaza' }, tasks)).toBe(true);
    expect(isPending({ kind: 'turno', href: '/app/partidos/otro' }, tasks)).toBe(false);
    expect(isPending({ kind: 'turno', href: '/app/partidos/reserva' }, tasks)).toBe(false);
    expect(isPending({ kind: 'completo', href: '/app/partidos/plaza' }, tasks)).toBeNull();
  });
});
