import { beforeEach, expect, it } from 'vitest';
import { DAY_MS } from '@/lib/domain/time';
import { forget, keep, pending } from '../invite-store';

let data: Map<string, string>;
const storage = {
  getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => { data.set(k, v); }, removeItem: (k: string) => { data.delete(k); },
} as Storage;
beforeEach(() => { data = new Map(); });

it('recuerda la invitación hasta que el partido ya se ha jugado, y se puede olvidar', () => {
  keep(storage, 'yo', 'abc_-123', 0);
  expect([pending(storage, 'yo', DAY_MS), pending(storage, 'yo', 9 * DAY_MS)]).toEqual(['abc_-123', null]);
  expect(pending(storage, 'otra', DAY_MS)).toBeNull();
  forget(storage);
  expect(pending(storage, 'yo', 0)).toBeNull();
});
it('no guarda ni devuelve nada que no sea un código', () => {
  keep(storage, 'yo', '../app/admin', 0);
  expect(pending(storage, 'yo', 0)).toBeNull();
  data.set('invitacion-pendiente', '{"who":"yo","code":"//malo","at":0}');
  expect(pending(storage, 'yo', 0)).toBeNull();
  data.set('invitacion-pendiente', 'roto');
  expect(pending(storage, 'yo', 0)).toBeNull();
});
