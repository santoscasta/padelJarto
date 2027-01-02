import Image, { type StaticImageData } from 'next/image';
import confirm from './como/confirmar.webp';
import find from './como/encontrar.webp';
import organise from './como/organizar.webp';

const STEPS: ReadonlyArray<Readonly<{ title: string; text: string; image: StaticImageData; alt: string }>> = [
  { title: 'Encuentra', text: 'Mira qué partidos hay cada día y únete a uno de tu nivel. También puedes decir cuándo te viene bien.', image: find, alt: 'Calendario de la semana con los partidos de un día y el botón Unirme.' },
  { title: 'Organiza', text: 'Crea el tuyo, compártelo por WhatsApp y completa el grupo de cuatro.', image: organise, alt: 'Ficha de un partido al que le faltan jugadores, con la pista vista desde arriba y el botón de WhatsApp.' },
  { title: 'Confirma', text: 'Uno de los cuatro reserva en el Área de Socios y apunta aquí la pista. Los demás lo ven al momento.', image: confirm, alt: 'Partido confirmado: cuatro jugadores y la pista reservada.' },
];

/** Tres pasos con pantallas de la app y personas inventadas. */
export const HowItWorks = () => (
  <section aria-labelledby="como-funciona" className="border-t border-linea bg-blanco">
    <div className="mx-auto flex max-w-[1240px] flex-col gap-6 px-4 py-10 lg:px-8 lg:py-14">
      <h2 id="como-funciona" className="text-pagina">Cómo funciona</h2>
      <ol className="grid gap-10 md:grid-cols-3 md:gap-8">
        {STEPS.map((s, i) => (
          <li key={s.title} className="mx-auto flex w-full max-w-sm flex-col gap-4 md:max-w-none">
            <div>
              <h3 className="text-hora"><span className="cifras mr-2 text-cesped">{i + 1}.</span>{s.title}</h3>
              <p className="mt-1">{s.text}</p>
            </div>
            <Image src={s.image} alt={s.alt} sizes="(min-width: 768px) 30vw, 24rem" className="h-auto w-full rounded-tarjeta border border-linea md:mt-auto" />
          </li>
        ))}
      </ol>
      <p className="text-menor text-tinta-suave">Las personas de las imágenes son inventadas.</p>
    </div>
  </section>
);
