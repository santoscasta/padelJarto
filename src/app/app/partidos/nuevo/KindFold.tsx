import { ChevronDown } from 'lucide-react';
import { Choice } from '@/components/ui/Choice';
import type { MatchKind } from '@/lib/domain/match';
import { LeftOut } from './LeftOut';
import type { kindOptions } from './options';
import type { Companion } from './types';

type Props = {
  summary: string;
  /** Vacío si no hay nada que elegir. */
  kinds: ReturnType<typeof kindOptions>; kind: MatchKind; onKind: (kind: MatchKind) => void;
  friendly: boolean; onFriendly: (friendly: boolean) => void;
  leftOut: ReadonlyArray<Companion>;
};

/** Tipo de partido, plegado: casi siempre vale lo que viene elegido. */
export function KindFold({ summary, kinds, kind, onKind, friendly, onFriendly, leftOut }: Props) {
  return (
    <details className="plegado">
      <summary className="flex min-h-12 items-center justify-between gap-3">
        <span>{summary}</span><span className="sr-only">. Cambiar el tipo de partido</span>
        <ChevronDown aria-hidden="true" />
      </summary>
      <div className="flex flex-col gap-5 pt-4">
        {kinds.length > 0 && (
          <div>
            <Choice<MatchKind> name="tipo" legend="Quién juega" columns={kinds.length === 3 ? 3 : 2} value={kind} onChange={onKind} options={kinds} />
            {kind === 'mixto' && <p className="mt-2 text-menor text-tinta-suave">Cada pareja, una mujer y un hombre.</p>}
            <LeftOut people={leftOut} by="este tipo de partido" />
          </div>
        )}
        <Choice
          name="cuenta" legend="¿Puntuable o amistoso?" value={friendly ? 'amistoso' : 'cuenta'} onChange={(v) => onFriendly(v === 'amistoso')}
          options={[
            { value: 'cuenta', label: 'Puntuable', hint: 'Al confirmar el resultado, cambia el nivel de los cuatro.' },
            { value: 'amistoso', label: 'Amistoso', hint: 'Podéis apuntar el resultado, pero el nivel no cambia.' },
          ]}
        />
      </div>
    </details>
  );
}
