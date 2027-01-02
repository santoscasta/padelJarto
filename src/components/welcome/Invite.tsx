'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { forget, keep, pending } from './invite-store';

/** En el modo privado de algunos navegadores no se puede guardar nada: entonces no hay recordatorio. */
function safely<T>(run: (s: Storage) => T): T | null {
  try { return run(window.localStorage); } catch { return null; }
}

/** Recuerda la invitación mientras se aprueba el alta. */
export function KeepInvite({ who, code }: { who: string; code: string }) {
  useEffect(() => { safely((s) => keep(s, who, code, Date.now())); }, [who, code]);
  return null;
}

/** En Inicio, la invitación que trajo a quien acaba de entrar. Se olvida al abrirla o al descartarla. */
export function InviteWaiting({ who }: { who: string }) {
  const [code, setCode] = useState<string | null>(null);
  // Solo existe en el dispositivo: el servidor no puede pintarla.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setCode(safely((s) => pending(s, who, Date.now()))); }, [who]);
  if (!code) return null;
  const done = () => { safely(forget); setCode(null); };
  return (
    <section aria-labelledby="te-invitaron" className="flex flex-col gap-3 rounded-tarjeta bg-oro-suave p-4">
      <h2 id="te-invitaron" className="text-seccion">Te invitaron a un partido</h2>
      <p>Es el enlace con el que llegaste. Ábrelo para ver si queda plaza.</p>
      <div className="flex flex-wrap gap-3">
        <Link href={`/p/${code}`} prefetch={false} onClick={done} className="boton boton-principal">Ver el partido</Link>
        <button type="button" onClick={done} className="boton boton-secundario">Descartar</button>
      </div>
    </section>
  );
}
