/** El Resumen del club: KPIs y bloques de Socios, Nivel y Actividad. Quien llama comprueba el permiso `socios`. */
import type { Deps } from '@/lib/service/deps';
import { leaveView, type LeaveView } from '@/lib/view/leave';
import { summarize, type Kpi } from '@/lib/view/summary';
import { Bars } from './Bars';

const EMPTY = 'Aún no hay datos.';

function KpiCard({ label, value }: Kpi) {
  return (
    <div className="tarjeta flex flex-col gap-1 p-4">
      <dt className="text-etiqueta text-tinta-suave">{label}</dt>
      <dd className="cifras text-dato text-tinta">{value}</dd>
    </div>
  );
}

function Rate({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-etiqueta text-tinta-suave">{label}</dt>
      <dd className="cifras text-tinta">{value}</dd>
    </div>
  );
}

function Block({ title, empty, children }: { title: string; empty?: boolean; children: React.ReactNode }) {
  return (
    <section className="tarjeta flex flex-col gap-4 p-5" aria-label={title}>
      <h3 className="text-seccion">{title}</h3>
      {empty ? <p className="text-tinta-suave">{EMPTY}</p> : children}
    </section>
  );
}

function Leaving({ view }: { view: LeaveView }) {
  return (
    <Block title="Por qué se van">
      <p className="text-menor text-tinta-suave">Respuestas sin nombre de quienes borran su cuenta, del último año.</p>
      {view.total === 0 ? <p className="text-tinta-suave">Aún no ha contestado nadie.</p> : <Bars title="Motivo principal" bars={view.bars} />}
      {view.comments.length > 0 && (
        <div className="flex flex-col gap-2">
          <h4 className="text-etiqueta font-semibold text-tinta">Lo que cuentan</h4>
          <ul className="flex flex-col gap-4">
            {view.comments.map((c) => (
              <li key={c.key}>
                <p className="break-words">{c.text}</p>
                <p className="text-menor text-tinta-suave">{c.reason} · {c.when}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Block>
  );
}

export async function Summary({ deps }: { deps: Deps }) {
  const [stats, leaving] = await Promise.all([deps.store.clubStats(deps.now()), leaveView(deps.store)]);
  const v = summarize(stats);
  return (
    <div className="flex flex-col gap-5">
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {v.kpis.map((k) => <KpiCard key={k.label} {...k} />)}
      </dl>

      <div className="grid gap-5 lg:grid-cols-2">
        <Block title="Socios" empty={!v.socios.hasData}>
          <Bars title="Por estado" bars={v.socios.estado} />
          <Bars title="Por sexo" bars={v.socios.sexo} />
          <dl className="flex flex-col gap-2">
            <Rate label="Con foto" value={v.socios.conFoto} />
            <Rate label="Aceptan correos" value={v.socios.correos} />
          </dl>
        </Block>

        <Block title="Nivel" empty={!v.nivel.hasData}>
          <dl>
            <Rate label="Nivel medio" value={v.nivel.medio} />
          </dl>
          <Bars title="Reparto por nivel" bars={v.nivel.bandas} />
          <dl className="flex flex-col gap-1">
            <Rate label="Con nivel medido" value={v.nivel.medido} />
          </dl>
          <p className="text-menor text-tinta-suave">El resto tiene nivel provisional del cuestionario.</p>
        </Block>
      </div>

      <Block title="Actividad" empty={!v.actividad.hasData}>
        <dl className="flex flex-wrap gap-x-10 gap-y-2">
          <Rate label="Últimos 30 días" value={String(v.actividad.d30)} />
          <Rate label="Últimos 90 días" value={String(v.actividad.d90)} />
          <Rate label="Sin llegar a cuatro, 30 días" value={v.actividad.sinCuatro} />
        </dl>
        <p className="text-menor text-tinta-suave">«Sin llegar a cuatro» son los partidos cancelados a los que les faltaba gente.</p>
        <div className="grid gap-5 lg:grid-cols-3">
          <Bars title="Por modalidad" bars={v.actividad.modalidad} />
          <Bars title="Amistosos y puntuables" bars={v.actividad.amistoso} />
          <Bars title="Cómo acabó la pista" bars={v.actividad.pista} />
        </div>
      </Block>

      <Leaving view={leaving} />
    </div>
  );
}
