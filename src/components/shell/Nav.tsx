'use client';
import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Bell, CalendarCheck, CircleUserRound, House, Plus } from 'lucide-react';
import { cn } from '@/lib/utils/cn';
import { createHref, rememberDay } from '@/lib/view/create-day';
import { bottomTab, placeOf, sectionOf } from '@/lib/view/nav';

/** «Crear» lleva siempre el último día que se miró en Partidos. */
function useCreateHref(): string {
  const path = usePathname();
  const dia = useSearchParams().get('dia');
  const [last, setLast] = useState<string | null>(null);
  const day = rememberDay(path, dia, last);
  if (day !== last) setLast(day);
  return createHref(day);
}

export function BottomNav() {
  const current = bottomTab(usePathname(), useSearchParams().get('de'));
  const create = useCreateHref();
  const items = [
    { href: '/app', text: 'Inicio', Icon: House, section: 'partidos' },
    { href: create, text: 'Crear', Icon: Plus, section: 'crear' },
    { href: '/app/mis-partidos', text: 'Mis partidos', Icon: CalendarCheck, section: 'mis-partidos' },
    { href: '/app/perfil', text: 'Perfil', Icon: CircleUserRound, section: 'perfil' },
  ] as const;
  return (
    <nav aria-label="Principal" className="barra-inferior fixed inset-x-0 bottom-0 z-40 border-t border-linea bg-blanco pb-[env(safe-area-inset-bottom)] lg:hidden">
      <ul className="mx-auto grid max-w-xl grid-cols-4">
        {items.map(({ href, text, Icon, section }) => {
          const active = section === current;
          return (
            <li key={section}>
              <Link href={href} aria-current={active ? 'page' : undefined} className={cn('pestana', section === 'crear' && 'pestana-crear')}>
                <span className="pestana-icono"><Icon aria-hidden="true" size={24} strokeWidth={active || section === 'crear' ? 2.5 : 2} /></span>{text}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

const topLink = (active: boolean) => cn('flex min-h-12 items-center gap-2 whitespace-nowrap border-b-3 px-2 font-semibold text-blanco xl:px-3',
  active ? 'border-oro' : 'border-transparent hover:border-blanco');
const TOP = [
  { href: '/app', text: 'Inicio', section: 'partidos' },
  { href: '/app/mis-partidos', text: 'Mis partidos', section: 'mis-partidos' },
  { href: '/app/competiciones', text: 'Torneos y liga', section: 'torneos' },
  { href: '/app/perfil', text: 'Perfil', section: 'perfil' },
] as const;

export function TopNav({ admin }: { admin: { pending: number } | null }) {
  const current = placeOf(usePathname(), useSearchParams().get('de'));
  const create = useCreateHref();
  return (
    <nav aria-label="Principal" className="hidden flex-1 lg:block">
      <ul className="flex items-center gap-1">
        {TOP.map(({ href, text, section }) => (
          <li key={section}><Link href={href} aria-current={section === current ? 'page' : undefined} className={topLink(section === current)}>{text}</Link></li>
        ))}
        {admin && (
          <li>
            <Link href="/app/admin" aria-current={current === 'admin' ? 'page' : undefined} className={topLink(current === 'admin')}>
              Administración{admin.pending > 0 && <Count n={admin.pending} label={admin.pending === 1 ? 'pendiente' : 'pendientes'} />}
            </Link>
          </li>
        )}
        <li className={cn('ml-auto border-y-3 border-transparent py-1', current === 'crear' && 'border-b-oro')}>
          <Link href={create} aria-current={current === 'crear' ? 'page' : undefined} className="boton boton-oro min-h-12 whitespace-nowrap max-xl:px-4"><span>Crear<span className={cn(admin && 'max-xl:hidden')}> partido</span></span></Link>
        </li>
      </ul>
    </nav>
  );
}

export function NoticesLink({ unread }: { unread: number }) {
  const active = sectionOf(usePathname()) === 'avisos';
  const label = unread > 0 ? `Avisos sin leer: ${unread}` : 'Avisos';
  return (
    <Link
      href="/app/avisos" aria-current={active ? 'page' : undefined} title={label} aria-label={label}
      className={cn('relative grid size-12 place-items-center border-y-3 border-transparent text-blanco', active ? 'border-b-oro' : 'rounded-campo hover:bg-cesped')}
    >
      <Bell aria-hidden="true" size={26} />
      {unread > 0 && <span className="absolute right-0 top-0"><Count n={unread} label="sin leer" /></span>}
    </Link>
  );
}

export function Count({ n, label }: { n: number; label: string }) {
  return (
    <span className="cifras inline-grid min-h-6 min-w-6 place-items-center rounded-full bg-oro px-1.5 text-etiqueta text-tinta">
      {n > 99 ? '99+' : n}<span className="sr-only"> {label}</span>
    </span>
  );
}
