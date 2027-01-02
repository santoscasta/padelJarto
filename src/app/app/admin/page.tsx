import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AdminTabs } from '@/components/admin/AdminTabs';
import { CompetitionsAdmin } from '@/components/admin/competitions/CompetitionsAdmin';
import { History } from '@/components/admin/History';
import { HoursForm } from '@/components/admin/HoursForm';
import { Indicators } from '@/components/admin/Indicators';
import { Members, TeamSection } from '@/components/admin/Members';
import { Requests } from '@/components/admin/Requests';
import { Reviews } from '@/components/admin/Reviews';
import { Summary } from '@/components/admin/Summary';
import { can, type Permission } from '@/lib/domain/roles';
import { freshDeps, pendingFor } from '@/lib/queries';
import { weeksFrom } from '@/lib/view/indicators';
import { requireActive } from '@/lib/session';

const SECTIONS = {
  resumen: { name: 'Resumen', needs: 'socios', heading: 'Resumen del club' },
  indicadores: { name: 'Indicadores', needs: 'socios' },
  solicitudes: { name: 'Solicitudes', needs: 'altas' },
  resultados: { name: 'Resultados', needs: 'resultados' },
  socios: { name: 'Socios', needs: 'socios' },
  equipo: { name: 'Equipo', needs: 'cargos' },
  competiciones: { name: 'Torneos y liga', needs: 'torneos' },
  horas: { name: 'Horas de los turnos', needs: 'horas' },
  historial: { name: 'Historial', needs: 'cargos' },
} as const satisfies Record<string, { name: string; needs: Permission; heading?: string }>;
type Section = keyof typeof SECTIONS;
const isSection = (id: unknown): id is Section => typeof id === 'string' && Object.hasOwn(SECTIONS, id);
const headingOf = (id: Section): string => {
  const s = SECTIONS[id];
  return 'heading' in s ? s.heading : s.name;
};

export async function generateMetadata({ searchParams }: PageProps<'/app/admin'>): Promise<Metadata> {
  const { seccion } = await searchParams;
  return { title: isSection(seccion) ? `${SECTIONS[seccion].name} · Administración` : 'Administración' };
}

export default async function AdminPage({ searchParams }: PageProps<'/app/admin'>) {
  const { member: me, role } = await requireActive();
  const { seccion, q, ausencias, socio, semanas } = await searchParams;
  const allowed = (Object.keys(SECTIONS) as Section[]).filter((id) => can(role, SECTIONS[id].needs));
  if (allowed.length === 0) notFound();
  const section = allowed.find((id) => id === seccion) ?? allowed[0];
  const deps = await freshDeps();
  const { store } = deps;
  const pending = await pendingFor(role);
  const counts: Partial<Record<Section, number>> = { solicitudes: pending.requests.length, resultados: pending.reviews.length, competiciones: pending.competitions };
  const text = typeof q === 'string' ? q.slice(0, 60) : '';

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-pagina">Administración</h1>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-10">
        <AdminTabs selected={section} tabs={allowed.map((id) => ({ id, name: SECTIONS[id].name, count: counts[id] ?? 0 }))} />
        <section aria-labelledby="seccion" className="flex min-w-0 max-w-3xl flex-col gap-5">
          <h2 id="seccion" className="text-seccion">{headingOf(section)}</h2>
          {section === 'resumen' && <Summary deps={deps} />}
          {section === 'indicadores' && <Indicators deps={deps} weeks={weeksFrom(semanas)} />}
          {section === 'solicitudes' && <Requests store={store} requests={pending.requests} />}
          {section === 'resultados' && <Reviews deps={deps} reviews={pending.reviews} me={me.id} />}
          {section === 'socios' && (
            <Members deps={deps} me={me.id} text={text} onlyAbsent={ausencias === '1'} canName={can(role, 'cargos')} asked={socio} />
          )}
          {section === 'equipo' && <TeamSection deps={deps} me={me.id} asked={socio} />}
          {section === 'competiciones' && <CompetitionsAdmin deps={deps} me={me.id} />}
          {section === 'horas' && <HoursForm hours={await store.getHours()} />}
          {section === 'historial' && <History store={store} />}
        </section>
      </div>
    </div>
  );
}
