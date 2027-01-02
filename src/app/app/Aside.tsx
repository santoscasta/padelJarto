import type { ReactNode } from 'react';
import Link from 'next/link';
import { BellRing, CalendarHeart, ChevronRight, Plus, type LucideIcon } from 'lucide-react';
import { LevelScale } from '@/components/profile/LevelScale';
import { formatLevel, isProvisional, levelBand, PROVISIONAL_MATCHES } from '@/lib/domain/level';
import { cn } from '@/lib/utils/cn';
import type { Member } from '@/lib/store/types';

function LevelPanel({ me }: { me: Member & { elo: number } }) {
  const soft = isProvisional(me.rated);
  return (
    <section className="tarjeta flex flex-col gap-3 p-4" aria-labelledby="tu-nivel">
      <h2 id="tu-nivel" className="flex items-baseline justify-between gap-3">
        <span className="font-semibold">Tu nivel</span>
        <span className="cifras text-hora text-cesped"><span aria-hidden="true">{soft && '≈'}</span>{formatLevel(me.elo)}</span>
      </h2>
      <LevelScale elo={me.elo} rated={me.rated} />
      <p className="flex flex-wrap items-center justify-between gap-x-3 text-menor">
        <span>{levelBand(me.elo).name} · {soft ? `Provisional, ${me.rated} de ${PROVISIONAL_MATCHES} partidos` : 'Estable'}</span>
        <Link href="/app/perfil" className="enlace inline-flex min-h-11 items-center">Ver mi perfil</Link>
      </p>
    </section>
  );
}

const Row = ({ href, Icon, children }: { href: string; Icon: LucideIcon; children: ReactNode }) => (
  <Link href={href} className="fila">
    <Icon aria-hidden="true" size={22} className="flex-none" /><span className="min-w-0 flex-1">{children}</span><ChevronRight aria-hidden="true" className="flex-none" />
  </Link>
);

type Props = {
  me: Member; when: string;
  /** Nulo si crear ya se ofrece en otro sitio o no puede. */
  createHref: string | null;
  /** Resumen de «Avísame», o nulo si ya se ofrece en otro sitio. */
  alerts: string | null;
  /** Franjas marcadas esta semana. */
  marked: number;
  /** La fila de torneos. */
  children: ReactNode;
};

/** Decir cuándo se puede jugar. En el móvil va arriba; en ancho, en la columna de al lado. `marked`: franjas ya marcadas. */
export const FindMates = ({ marked, className }: { marked: number; className?: string }) => (
  <Link href="/app/quiero" className={cn('tarjeta fila rounded-tarjeta', className)}>
    <CalendarHeart aria-hidden="true" size={24} className="flex-none text-cesped" />
    <span className="min-w-0 flex-1">Buscar compañeros
      <span className="block text-menor font-normal text-tinta-suave">{marked === 0 ? 'Di cuándo puedes esta semana' : `Has marcado ${marked} ${marked === 1 ? 'franja' : 'franjas'} esta semana`}</span>
    </span>
    <ChevronRight aria-hidden="true" className="flex-none" />
  </Link>
);

/** Lo complementario de Inicio: crear otro, avisos, torneos y nivel. */
export const Aside = ({ me, when, createHref, alerts, marked, children }: Props) => (
  <aside className="flex min-w-0 flex-col gap-5" aria-label="Más opciones">
    {me.elo !== null && <FindMates marked={marked} className="hidden lg:flex" />}
    <div className="tarjeta overflow-hidden">
      {createHref && <Row href={createHref} Icon={Plus}>Crear otro partido para {when}</Row>}
      {alerts && <Row href="/app/avisame" Icon={BellRing}>Mis alertas<span className="block text-menor font-normal">{alerts}</span></Row>}
      {children}
    </div>
    {me.elo !== null && <LevelPanel me={{ ...me, elo: me.elo }} />}
  </aside>
);
