import Link from 'next/link';

/** La primera vez, sin partidos ni días marcados: dos caminos y ningún tutorial. */
export const FirstSteps = () => (
  <section aria-labelledby="primeros-pasos" className="tarjeta flex flex-col gap-3 p-4 sm:p-5">
    <h2 id="primeros-pasos" className="text-hora">Tu primer partido</h2>
    <p>Di cuándo puedes y te avisamos si hay gente de tu nivel, o elige un partido aquí abajo.</p>
    <div className="flex flex-wrap gap-3">
      <Link href="/app/quiero" className="boton boton-principal">Decir cuándo puedo</Link>
      <a href="#encuentra" className="boton boton-secundario">Ver partidos</a>
    </div>
  </section>
);
