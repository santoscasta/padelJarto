import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { at, FOUR, match } from '@/lib/domain/__tests__/helpers';
import type { Match } from '@/lib/domain/match';
import type { Member } from '@/lib/store/types';
import { detailOf } from '../detail';

vi.mock('@/app/actions/matches', () => ({}));
vi.mock('@/app/actions/social', () => ({}));
vi.mock('@/components/ui/useAct', () => ({ useAct: () => ({ run: vi.fn(), pending: false, error: null, clear: vi.fn() }) }));
vi.mock('@/components/ui/Toast', () => ({ useToast: () => vi.fn() }));
const { MoreActions } = await import('../MoreActions');
const { CourtBlock } = await import('../CourtBlock');

const now = at('2026-12-24', '20:00');
const member = (id: string): Member => ({
  id, status: 'aprobado', role: 'socio', firstName: id.toUpperCase(), lastName: 'Secreto', memberNumber: '1', gender: 'nd', email: `${id}@example.com`,
  elo: 1200, rated: 10, played: 10, won: 5, mail: true, photo: null, reason: null, requestedAt: now, decidedAt: now,
});
const people = new Map([...FOUR, 'z'].map((id) => [id, member(id)]));
const detail = (me: string, isAdmin = false, patch: Partial<Match> = {}, when = now) => detailOf({
  match: match([...FOUR], patch), people, me: member(me), isAdmin, now: when, block: 'x', waitBlock: 'x', code: null, hours: ['18:00', '19:30'], taken: {}, pass: null,
  companions: [], partners: [], hopeful: [], reported: [], repeated: null, mutes: [], from: null, chat: null,
});

describe('qué sale del servidor según quién mira', () => {
  it.each([['socio ajeno', 'z', false], ['administrador ajeno', 'z', true]] as const)('%s: nombres cortos, ni un apellido ni un correo', (_, me, isAdmin) => {
    const sent = JSON.stringify(detail(me, isAdmin));
    expect(sent).not.toContain('Secreto');
    expect(sent).not.toContain('@example.com');
    expect(detail(me, isAdmin)).toMatchObject({ chat: null, duty: null, invited: null, court: { holder: null, holderId: null } });
  });
  it('quien juega ve los apellidos de su partido, y nadie ve correos', () => {
    const sent = JSON.stringify(detail('b'));
    expect(sent).toContain('B Secreto');
    expect(sent).not.toContain('@example.com');
  });
});

describe('gestionar el partido va aparte', () => {
  const html = (me: string, isAdmin = false) => renderToStaticMarkup(<MoreActions detail={detail(me, isAdmin)} open={vi.fn()} />);
  it('quien organiza lo encuentra plegado, sin lo de administración', () => {
    expect(html('a')).toMatch(/<details[^>]*>.*Gestionar partido.*Cancelar partido.*<\/details>/);
    expect(html('a')).not.toContain('Quitar jugador');
  });
  it('quien administra ve lo suyo con su nombre, y un jugador normal no ve nada de eso', () => {
    expect(html('z', true)).toMatch(/Como administrador.*Quitar jugador.*Cancelar partido/);
    expect(html('b')).not.toContain('Gestionar partido');
    expect(html('b')).toContain('Darme de baja');
  });
});

describe('a quién se le pide la pista', () => {
  const open = at('2026-12-25', '09:00');
  const html = (me: string, when: number) => renderToStaticMarkup(<CourtBlock first detail={detail(me, false, {}, when)} open={vi.fn()} />);
  it('a quien se encarga, con dos acciones distintas', () => {
    expect(html('a', open)).toContain('Te toca reservar');
    expect(html('a', open)).toContain('Ir al Área de Socios');
    expect(html('a', open)).toContain('Ya he reservado');
  });
  it('a los demás no se les pide que reserven', () => {
    expect(html('b', open)).toContain('Se encarga A S.');
    expect(html('b', open)).not.toContain('Ir al Área de Socios');
  });
  it('antes de medianoche se dice cuándo se abre, sin botón', () => {
    expect(html('a', now)).toContain('La reserva se abre el viernes 25 a las 00:00.');
    expect(html('a', now)).not.toContain('Ir al Área de Socios');
  });
});
