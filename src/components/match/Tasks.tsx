import Link from 'next/link';
import { ChevronRight, CircleAlert } from 'lucide-react';
import { cn } from '@/lib/utils/cn';
import { withOrigin, type OriginKey } from '@/lib/view/origin';
import { tasksText, type DayRow, type MyTask } from '@/lib/view/my-tasks';

/** Primero hasta cuándo y luego de qué partido: son días distintos y no van en la misma línea. */
function TaskText({ task: t }: { task: MyTask }) {
  return (
    <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
      {t.text}
      {t.deadline && <span className="cifras block text-menor">{t.deadline}</span>}
      <span className="cifras block text-menor font-normal">{t.detail}</span>
    </span>
  );
}

/** Una fila por cosa. `from`: la pantalla a la que se vuelve. */
export const TaskList = ({ tasks, from }: { tasks: ReadonlyArray<MyTask>; from: OriginKey }) => (
  <ul className="tarjeta overflow-hidden">
    {tasks.map((t) => (
      <li key={t.id} className="border-t border-linea first:border-t-0">
        <Link href={withOrigin(t.href, from)} className={cn('fila', t.soon && 'fila-urgente')}>
          <TaskText task={t} /><ChevronRight aria-hidden="true" className="flex-none" />
        </Link>
      </li>
    ))}
  </ul>
);

const MAX_STRIP = 2;
/** En la portada, lo más urgente y cuántas cosas hay en total. `shown`: la que ya sale en «Tu próximo partido». */
export function TaskStrip({ tasks, shown }: { tasks: ReadonlyArray<MyTask>; shown: string | null }) {
  const others = tasks.filter((t) => t.match === null || t.match !== shown);
  if (others.length === 0) return null;
  // Una plaza por contestar no puede tapar una pista por reservar, ni al revés.
  const visible = others.filter((t, i) => i === 0 || (i < MAX_STRIP && t.soon));
  return (
    <section aria-label="Te toca a ti" className="flex flex-col">
      <ul className="overflow-hidden rounded-campo">
        {visible.map((t) => (
          <li key={t.id} className="border-t border-oro first:border-t-0">
            <Link href={t.href} className="fila fila-urgente">
              <CircleAlert aria-hidden="true" size={24} className="flex-none" />
              <TaskText task={t} /><ChevronRight aria-hidden="true" className="flex-none" />
            </Link>
          </li>
        ))}
      </ul>
      {others.length > visible.length && <Link href="/app/mis-partidos" className="enlace inline-flex min-h-12 items-center self-start">{tasksText(tasks.length)}</Link>}
    </section>
  );
}

/** Lo de ese día que solo ve quien mira: no está en la lista abierta ni en ningún número. */
export function DayTasks({ rows }: { rows: ReadonlyArray<DayRow> }) {
  if (rows.length === 0) return null;
  return (
    <section aria-labelledby="solo-para-ti" className="flex flex-col gap-3">
      <h2 id="solo-para-ti" className="text-seccion">Solo para ti</h2>
      <ul className="tarjeta overflow-hidden">
        {rows.map((t) => { const verb = t.answer ? 'Responder' : 'Ver partido'; return (
          <li key={t.id} className="fila fila-urgente relative flex-wrap">
            <span className="min-w-0 flex-[1_1_12rem] [overflow-wrap:anywhere]">
              {t.day.name} · <span className="cifras">{t.day.time}</span>
              {(t.deadline ?? t.day.about) && <span className="cifras block text-menor font-normal">{t.deadline ?? t.day.about}</span>}
            </span>
            <Link href={t.href} className="boton boton-principal boton-breve after:absolute after:inset-0" aria-label={`${verb}: ${t.day.name.toLowerCase()}, a las ${t.day.time}`}>{verb}</Link>
          </li>
        ); })}
      </ul>
    </section>
  );
}
