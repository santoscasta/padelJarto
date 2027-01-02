import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Link from 'next/link';
import { Check } from 'lucide-react';
import { redirect } from 'next/navigation';
import { signIn, signInDemo } from '@/app/actions/session';
import { Brand, River } from '@/components/brand/Brand';
import { HowItWorks } from '@/components/login/HowItWorks';
import { OpenOutside } from '@/components/login/OpenOutside';
import { Pista } from '@/components/match/Pista';
import { ErrorText } from '@/components/ui/Notice';
import { SubmitButton } from '@/components/ui/SubmitButton';
import { DEMO_LOGINS } from '@/lib/demo/seed';
import { appUrl, canSignIn, isDemo } from '@/lib/env';
import { isInAppBrowser } from '@/lib/in-app-browser';
import { safePath } from '@/lib/safe-path';
import { getViewer } from '@/lib/session';
import type { SeatView } from '@/lib/view/match-view';

export const metadata: Metadata = { title: 'Entrar' };

/** Personas inventadas: aquí no se enseña a ningún socio. */
const sample = (seat: 1 | 2 | 3, name: string, initials: string, level: string): SeatView =>
  ({ id: null, memberId: `ejemplo-${seat}`, name, initials, photo: null, seat, level, provisional: seat === 3, isMe: false });
const SEATS = [sample(1, 'Marta R.', 'MR', '3,5'), sample(2, 'Ana P.', 'AP', '3,1'), sample(3, 'Jaime L.', 'JL', '3,6'), null];

function GoogleG() {
  return (
    <svg viewBox="0 0 48 48" width="22" height="22" aria-hidden="true" className="rounded-full bg-blanco p-0.5">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.700 1.200 9.200 3.600l6.900-6.900C35.900 2.400 30.500 0 24 0 14.600 0 6.500 5.400 2.600 13.200l8 6.200C12.400 13.700 17.700 9.500 24 9.500z" />
      <path fill="#4285F4" d="M47 24.500c0-1.600-.2-3.100-.4-4.500H24v9h12.900c-.6 3-2.300 5.500-4.800 7.200l7.700 6C44.400 38 47 31.800 47 24.500z" />
      <path fill="#FBBC05" d="M10.500 28.600A14.500 14.500 0 0 1 9.500 24c0-1.600.3-3.200.8-4.600l-8-6.200A24 24 0 0 0 0 24c0 3.900.9 7.500 2.600 10.800l7.900-6.200z" />
      <path fill="#34A853" d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.700-6c-2.200 1.500-4.900 2.300-8.200 2.300-6.300 0-11.600-4.200-13.500-9.900l-8 6.200C6.500 42.600 14.600 48 24 48z" />
    </svg>
  );
}

const NEEDS = ['Ser socio o aspirante del Náutico', 'Tener 18 años o más', 'Una cuenta de Google'] as const;

const PERKS = ['Partidos de tu nivel, cada día de la semana', 'Te avisamos cuando haya gente para jugar', 'Tu nivel se ajusta con cada resultado'] as const;
const Perks = () => <ul className="flex list-disc flex-col gap-1 pl-5">{PERKS.map((text) => <li key={text}>{text}</li>)}</ul>;

function Requirements() {
  return (
    <section aria-labelledby="necesitas" className="border-t border-linea pt-5">
      <h2 id="necesitas" className="mb-2 text-seccion">Para entrar necesitas</h2>
      <ul className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
        {NEEDS.map((text) => <li key={text} className="flex items-start gap-2"><Check aria-hidden="true" size={20} strokeWidth={3} className="mt-0.5 flex-none text-cesped" />{text}</li>)}
      </ul>
      <p className="mt-3 text-menor text-tinta-suave">La primera vez, un administrador comprueba tus datos antes de darte paso.</p>
    </section>
  );
}

export default async function LoginPage({ searchParams }: PageProps<'/login'>) {
  const query = await searchParams;
  const next = safePath(typeof query.next === 'string' ? query.next : null);
  if (await getViewer()) redirect(next);
  const inApp = !isDemo() && canSignIn() && isInAppBrowser((await headers()).get('user-agent'));

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sobre-cesped bg-cesped-hondo px-4 py-3 lg:px-8 lg:py-4"><div className="mx-auto max-w-[1240px]"><Brand size={40} tagline /></div></header>
      <River />
      <main className="mx-auto grid w-full max-w-[1240px] flex-1 grid-cols-[minmax(0,1fr)] items-start gap-8 px-4 py-6 sm:py-10 lg:grid-cols-2 lg:content-center lg:items-center lg:gap-16 lg:px-8">
        <div className="mx-auto flex w-full min-w-0 max-w-xl flex-col gap-5 lg:mx-0">
          <h1 className="[overflow-wrap:anywhere] text-entrada lg:text-entrada-ancha">Juega más al pádel en el Náutico</h1>
          <p>Encuentra partidos de tu nivel, completa el grupo de cuatro y ten claro quién reserva la pista.</p>
          <div className="lg:hidden" aria-hidden="true"><Pista seats={SEATS} /></div>
          {query.error && <ErrorText>No hemos podido entrar con Google. Inténtalo otra vez.</ErrorText>}
          {inApp && <OpenOutside url={`${appUrl()}${next}`} />}
          {isDemo() ? (
            <form action={signInDemo} className="flex w-full flex-col gap-3 sm:max-w-sm">
              <input type="hidden" name="next" value={next} />
              <p className="font-semibold">Demostración con datos inventados. Entra como:</p>
              {DEMO_LOGINS.map((l, i) => (
                <button key={l.id} name="id" value={l.id} className={`boton ${i ? 'boton-secundario' : 'boton-principal'}`}>{l.label}</button>
              ))}
            </form>
          ) : !canSignIn() ? (
            <p className="rounded-campo bg-cielo-suave px-4 py-3 font-semibold">Todavía no se puede entrar. Abriremos pronto.</p>
          ) : (
            <form action={signIn}>
              <input type="hidden" name="next" value={next} />
              <SubmitButton pendingText="Abriendo Google…" className="w-full sm:w-auto sm:min-w-80"><GoogleG />Entrar con Google</SubmitButton>
            </form>
          )}
          <Perks />
          <Requirements />
        </div>
        <div className="hidden lg:block" aria-hidden="true"><Pista seats={SEATS} big /></div>
      </main>
      <HowItWorks />
      <footer className="pt-8 mx-auto w-full max-w-[calc(36rem+32px)] px-4 lg:max-w-[1240px] pb-8 text-menor text-tinta-suave lg:px-8">
        <p className="max-w-2xl">Pádel Náutico es una iniciativa de socios. No es una app oficial del Club Náutico Sevilla. Las pistas se reservan en el Área de Socios.</p>
        <Link href="/privacidad" className="enlace inline-flex min-h-12 items-center">Privacidad</Link>
      </footer>
    </div>
  );
}
