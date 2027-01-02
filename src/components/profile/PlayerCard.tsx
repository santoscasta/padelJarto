import { Face } from '@/components/match/Pista';
import { formatLevel, levelBand, PROVISIONAL_MATCHES } from '@/lib/domain/level';
import { fullName } from '@/lib/service/deps';
import type { Member } from '@/lib/store/types';
import { faceOf } from '@/lib/view/match-view';
import { lostOf, nextBand, provisionalLeft } from '@/lib/view/progress';
import { LevelScale } from './LevelScale';

const Stat = ({ name, value }: { name: string; value: number }) => (
  <div className="flex flex-col-reverse"><dt className="text-menor">{name}</dt><dd className="cifras text-dato">{value}</dd></div>
);

/** Faltan partidos para que el nivel sea fiable: cuántos llevas y qué significa. */
function Provisional({ rated }: { rated: number }) {
  const left = provisionalLeft(rated);
  return (
    <div className="flex flex-col gap-2 rounded-campo bg-blanco p-4 text-tinta">
      <p><strong>Nivel provisional.</strong> {left === 1 ? 'Te falta 1 partido' : `Te faltan ${left} partidos`} para que sea estable. Hasta entonces se mueve más.</p>
      <div className="pasos" aria-hidden="true">{Array.from({ length: PROVISIONAL_MATCHES }, (_, i) => <span key={i} className={i < rated ? 'hecho' : undefined} />)}</div>
      <p className="cifras text-menor">{rated} de {PROVISIONAL_MATCHES} partidos puntuables. Mientras tanto verás ≈ delante de tu nivel.</p>
    </div>
  );
}

/** Las reglas de verdad: `rating.ts` y `PROVISIONAL_MATCHES`. */
const HowLevel = () => (
  <details id="como-se-calcula" className="scroll-mt-24">
    <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold underline underline-offset-4">Cómo se calcula</summary>
    <ul className="list-disc space-y-2 pl-5 pt-2">
      <li>Va de 1,0 a 7,0. Sube si ganas y baja si pierdes, y se mueve más cuando el resultado sorprende.</li>
      <li>Los primeros {PROVISIONAL_MATCHES} partidos puntuables es provisional y cambia más deprisa. El signo ≈ quiere decir eso.</li>
      <li>Solo cuentan los resultados confirmados. Los amistosos y los empates no lo mueven.</li>
      <li>Tu nivel se dice con un decimal. Lo que sube o baja en cada partido, con dos, porque suele ser muy poco.</li>
      <li>Un administrador puede ajustarlo si no encaja contigo. Te avisamos con el motivo.</li>
    </ul>
  </details>
);

function Level({ elo, rated }: { elo: number; rated: number }) {
  const band = levelBand(elo);
  const next = nextBand(elo);
  const soft = provisionalLeft(rated) > 0;
  return (
    <section aria-labelledby="nivel" className="flex flex-col gap-4">
      <h2 id="nivel" className="flex flex-wrap items-end gap-x-4 gap-y-1">
        <span className="cifras whitespace-nowrap text-nivel text-[length:min(var(--text-nivel),26vw)] text-oro"><span className="sr-only">Nivel </span><span aria-hidden="true">{soft && '≈'}</span>{formatLevel(elo)}</span>
        <span className="pb-1"><span className="block text-hora">{band.name}</span>{!soft && <span className="block text-menor">Nivel estable</span>}</span>
      </h2>
      <LevelScale elo={elo} rated={rated} />
      <p>{band.text}{next && !soft && <> Te falta {next.left} para el nivel {next.name.toLowerCase()}.</>}</p>
      {soft && <Provisional rated={rated} />}
      <HowLevel />
    </section>
  );
}

/** La ficha del jugador: quién es, su nivel y su balance. */
export function PlayerCard({ me }: { me: Member }) {
  const lost = lostOf(me);
  const draws = me.played - me.rated;
  return (
    <div className="ficha flex flex-col gap-5 p-5 sm:p-6">
      <header className="flex flex-wrap items-center gap-4">
        <span className="cara [--cara:72px]"><Face face={faceOf(me)} /></span>
        <h1 className="min-w-0 flex-1 text-pagina [overflow-wrap:anywhere]">{fullName(me)}</h1>
      </header>
      {me.elo !== null && <Level elo={me.elo} rated={me.rated} />}
      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 min-[360px]:flex min-[360px]:flex-wrap sm:gap-x-10 border-t border-blanco/25 pt-4">
        <Stat name="Jugados" value={me.played} />
        <Stat name="Ganados" value={me.won} />
        {lost !== null && <Stat name="Perdidos" value={lost} />}
        {lost !== null && draws > 0 && <Stat name="Empates" value={draws} />}
      </dl>
    </div>
  );
}
