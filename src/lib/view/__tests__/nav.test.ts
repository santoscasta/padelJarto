import { describe, expect, it } from 'vitest';
import { bottomTab, sectionOf } from '../nav';

describe('en qué parte del menú está cada pantalla', () => {
  it.each([
    ['/app', 'partidos'],
    ['/app/partidos/abc', 'partidos'],
    ['/app/partidos/abc/resultado', 'partidos'],
    ['/app/quiero', 'partidos'],
    ['/app/avisame', 'partidos'],
    ['/app/competiciones', 'torneos'],
    ['/app/competiciones/abc/cruces/def', 'torneos'],
    ['/app/socios/abc', 'partidos'],
    ['/app/partidos/nuevo', 'crear'],
    ['/app/mis-partidos', 'mis-partidos'],
    ['/app/perfil', 'perfil'],
    ['/app/perfil/editar', 'perfil'],
    ['/app/companeros', 'perfil'],
    ['/app/admin', 'admin'],
    ['/app/avisos', 'avisos'],
  ])('%s va en %s', (path, section) => {
    expect(sectionOf(path)).toBe(section);
  });

  it('una ficha abierta desde Mis partidos se queda en esa pestaña', () => {
    expect(bottomTab('/app/partidos/abc', 'mis-partidos')).toBe('mis-partidos');
    expect(bottomTab('/app/partidos/abc', 'perfil')).toBe('perfil');
    expect(bottomTab('/app/partidos/abc', 'constructor')).toBe('partidos');
    expect(bottomTab('/app', 'mis-partidos')).toBe('partidos');
  });

  it('no marca nada en una dirección que no conoce', () => {
    expect(sectionOf('/app/otra')).toBeNull();
    expect(sectionOf('/app/avisosviejos')).toBeNull();
  });

  it('en el móvil, Administración cuelga de Perfil porque no tiene sitio propio', () => {
    expect(bottomTab('/app/admin')).toBe('perfil');
    expect(bottomTab('/app/companeros')).toBe('perfil');
    expect(bottomTab('/app')).toBe('partidos');
    expect(bottomTab('/app/competiciones')).toBe('partidos');
  });
});
