import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Plain } from '@/components/shell/Plain';
import { getViewer, isActive } from '@/lib/session';
import { freshDeps } from '@/lib/queries';
import { TEXT_NO_MATCH } from '@/lib/service/deps';
import { sharedMatch } from '@/lib/service/shared';
import { getDeps } from '@/lib/store';
import { previewOf, type Preview } from '@/lib/view/preview';
import { SIZE } from './imagen/PreviewImage';

/** Sin base de datos no hay vista previa, pero la página se abre igual. */
async function findPreview(code: string): Promise<{ preview: Preview; version: number } | null> {
  try {
    const { store, now } = await getDeps();
    const shared = await sharedMatch(store, code);
    const preview = shared && previewOf(shared.match, new Map(), now());
    return preview && { preview, version: shared.match.version };
  } catch (e: unknown) {
    console.error('[vista previa]', e instanceof Error ? e.message : 'desconocido');
    return null;
  }
}

/** Lo que enseña WhatsApp al pegar el enlace. Si el partido ya no se puede jugar, la imagen de siempre. */
export async function generateMetadata({ params }: PageProps<'/p/[codigo]'>): Promise<Metadata> {
  const { codigo } = await params;
  const found = await findPreview(codigo);
  if (!found) return { title: 'Partido de pádel' };
  const { preview, version } = found;
  const { title } = preview;
  const description = preview.details.join(' · ');
  // La versión cambia la dirección: si alguien se apunta, quien lo comparta después verá la imagen nueva.
  const images = [{ url: `/p/${encodeURIComponent(codigo)}/imagen?v=${version}`, ...SIZE, alt: `${title}. ${description}` }];
  return {
    title, description,
    openGraph: { title, description, images, siteName: 'Pádel Náutico', locale: 'es_ES', type: 'website' },
    twitter: { card: 'summary_large_image', title, description, images },
  };
}

export default async function SharedLinkPage({ params }: PageProps<'/p/[codigo]'>) {
  const { codigo } = await params;
  const viewer = await getViewer();
  if (isActive(viewer)) {
    const shared = await sharedMatch((await freshDeps()).store, codigo);
    if (shared) redirect(`/app/partidos/${shared.match.id}${shared.pass ? `?c=${encodeURIComponent(codigo)}` : ''}`);
    return (
      <Plain session>
        <h1 className="text-pagina">No está aquí</h1>
        <p>{TEXT_NO_MATCH}</p>
        <Link href="/app" className="boton boton-principal self-start">Ver partidos</Link>
      </Plain>
    );
  }
  if (viewer) redirect(`/alta?enlace=${encodeURIComponent(codigo)}`);
  return (
    <Plain>
      <h1 className="text-pagina">Te han invitado a un partido de pádel</h1>
      <p>Para verlo hay que ser socio o aspirante del Náutico y tener cuenta en Pádel Náutico.</p>
      <Link href={`/login?next=${encodeURIComponent(`/p/${codigo}`)}`} className="boton boton-principal self-start">Entrar para verlo</Link>
    </Plain>
  );
}
