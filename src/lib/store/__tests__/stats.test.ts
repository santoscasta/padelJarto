/** Los números agregados del Resumen: el almacén en memoria y la base de datos cuentan igual. */
import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import { match } from '@/lib/domain/__tests__/helpers';
import type { Court, CourtState, Match, MatchKind } from '@/lib/domain/match';
import type { Db } from '../db';
import { MemoryStore } from '../memory-store';
import { PgStore } from '../pg-store';
import type { ClubStats, Member, Store } from '../types';

const NOW = Date.parse('2026-12-24T10:00:00Z');
const uid = (): string => randomUUID();

const ids = { A: uid(), B: uid(), C: uid(), D: uid(), E: uid(), F: uid() };
const member = (id: string, patch: Partial<Member> = {}): Member => ({
  id, status: 'aprobado', role: 'socio', firstName: 'Socio', lastName: 'Ejemplo', memberNumber: null, gender: 'nd',
  email: `${id}@example.com`, elo: 1200, rated: 0, played: 0, won: 0, mail: true, photo: null, reason: null,
  requestedAt: NOW, decidedAt: NOW, ...patch,
});
const MEMBERS: ReadonlyArray<Member> = [
  member(ids.A, { gender: 'mujer', elo: 1200, rated: 12, photo: 'A.webp', mail: true }),
  member(ids.B, { gender: 'hombre', elo: 1600, rated: 3, photo: null, mail: false }),
  member(ids.C, { gender: 'nd', elo: null, rated: 0, photo: null, mail: true }),
  member(ids.D, { status: 'pendiente' }),
  member(ids.E, { status: 'suspendido' }),
  member(ids.F, { status: 'borrado' }),
];

// Una pista reservada necesita número y titular; las demás van en blanco.
const court = (state: CourtState): Court =>
  state === 'reservada' ? { state, number: 1, holderId: ids.A } : { state, number: null, holderId: null };
const game = (day: string, kind: MatchKind, state: CourtState, friendly: boolean, status: Match['status'] = 'cerrado'): Match =>
  match([ids.A], { id: uid(), code: uid().replaceAll('-', '').slice(0, 16), day, kind, court: court(state), friendly, status });

// Un socio (A) organiza varios partidos en días distintos: no chocan entre sí.
const GAMES: ReadonlyArray<Match> = [
  game('2026-12-20', 'todos', 'reservada', false), // dentro de 30
  game('2026-12-05', 'mixto', 'sin_reservar', true), // dentro de 30, amistoso
  game('2026-10-15', 'femenino', 'no_conseguida', false), // dentro de 90, no de 30
  game('2026-05-01', 'todos', 'reservada', false), // fuera de 90
  game('2026-12-10', 'todos', 'sin_reservar', false, 'cancelado'), // no se jugó: eran menos de cuatro
  game('2026-10-10', 'todos', 'sin_reservar', false, 'cancelado'), // lo mismo, hace más de 30 días
  game('2026-12-27', 'todos', 'sin_reservar', false, 'cancelado'), // cancelado, pero de un día que no ha llegado
  match([ids.A, ids.B, ids.C, ids.D], { id: uid(), code: 'cuatrocancelado1', day: '2026-12-11', status: 'cancelado' }), // eran cuatro
  game('2026-12-24', 'mixto', 'reservada', true, 'programado'), // hoy, pero más tarde
  game('2026-12-28', 'femenino', 'no_conseguida', false, 'programado'), // por jugar
];

async function seed(store: Store): Promise<void> {
  for (const m of MEMBERS) await store.insertMember(m);
  for (const g of GAMES) expect(await store.commit({ match: g, expected: null, levels: [], notices: [] })).toBe('ok');
}

function expectSeeded(stats: ClubStats): void {
  expect(stats.byStatus).toEqual({ aprobado: 3, pendiente: 1, rechazado: 0, suspendido: 1, borrado: 1 });
  expect(stats.gender).toEqual({ mujer: 1, hombre: 1, nd: 1 });
  expect(stats.withPhoto).toBe(1);
  expect(stats.withMail).toBe(2);
  expect(stats.measured).toBe(1);
  expect([...stats.elos].sort((a, b) => a - b)).toEqual([1200, 1600]);
  expect(stats.matches30).toBe(2);
  expect(stats.matches90).toBe(3);
  expect(stats.reserved30).toBe(1);
  expect(stats.short30).toBe(1);
  expect(stats.kind30).toEqual({ todos: 1, femenino: 0, masculino: 0, mixto: 1 });
  expect(stats.amistosos30).toBe(1);
  expect(stats.competitivos30).toBe(1);
  expect(stats.court30).toEqual({ sin_reservar: 1, reservada: 1, no_conseguida: 0 });
}

/** Lo de los indicadores: la memoria y la base de datos responden igual. */
async function expectActivity(store: Store): Promise<void> {
  const { matches, approved, first } = await store.activity('2026-12-10');
  expect(matches.map((m) => m.day).filter((d) => d >= '2026-12-10').toSorted()).toEqual(['2026-12-10', '2026-12-11', '2026-12-20', '2026-12-24', '2026-12-27', '2026-12-28']);
  expect(approved.map((p) => p.id).toSorted()).toEqual([ids.A, ids.B, ids.C].toSorted());
  expect(approved[0].at).toBe(NOW);
  expect(first).toBe(GAMES[0].createdAt);
}

describe('clubStats en memoria', () => {
  it('actividad para los indicadores', async () => {
    const store = new MemoryStore(() => NOW);
    await seed(store);
    await expectActivity(store);
  });

  it('cuenta socios y partidos igual que la base de datos', async () => {
    const store = new MemoryStore(() => NOW);
    await seed(store);
    expectSeeded(await store.clubStats(NOW));
  });

  it('un club recién abierto no da NaN: todo a cero y sin niveles', async () => {
    const stats = await new MemoryStore(() => NOW).clubStats(NOW);
    expect(stats.byStatus).toEqual({ aprobado: 0, pendiente: 0, rechazado: 0, suspendido: 0, borrado: 0 });
    expect(stats.gender).toEqual({ mujer: 0, hombre: 0, nd: 0 });
    expect(stats.elos).toEqual([]);
    expect(stats.matches30).toBe(0);
    expect(stats.reserved30).toBe(0);
  });
});

describe('clubStats en la base de datos', () => {
  const lite = new PGlite();
  const db: Db = { query: (sql, params) => lite.query<Record<string, unknown>>(sql, params) };
  const store = new PgStore(db);
  beforeAll(async () => {
    const dir = path.resolve('db/migrations');
    for (const f of readdirSync(dir).filter((x) => x.endsWith('.sql')).sort()) await lite.exec(readFileSync(path.join(dir, f), 'utf8'));
    await seed(store);
  }, 30_000);

  it('cuenta socios y partidos con las mismas cifras que en memoria', async () => {
    expectSeeded(await store.clubStats(NOW));
  });
  it('actividad para los indicadores', () => expectActivity(store));
});
