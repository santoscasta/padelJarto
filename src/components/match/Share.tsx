'use client';
import { useState, useSyncExternalStore } from 'react';
import { Copy, MessageCircle, Share2 } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/lib/utils/cn';

export const whatsappUrl = (text: string): string => `https://wa.me/?text=${encodeURIComponent(text)}`;

export function WhatsappLink({ text, main = false, children }: { text: string; main?: boolean; children: string }) {
  return (
    <a href={whatsappUrl(text)} target="_blank" rel="noopener noreferrer" className={cn('boton', main ? 'boton-principal' : 'boton-secundario')}>
      <MessageCircle aria-hidden="true" size={22} />{children}<span className="sr-only"> (se abre en otra pestaña)</span>
    </a>
  );
}

const never = () => () => {};
const canShare = () => typeof navigator.share === 'function';

/** El menú de compartir del dispositivo, para todo lo que no es WhatsApp. Donde no lo hay, no sale. */
export function NativeShare({ text }: { text: string }) {
  const native = useSyncExternalStore(never, canShare, () => false);
  const [failed, setFailed] = useState(false);
  if (!native || failed) return null;
  const share = async () => {
    try {
      await navigator.share({ text });
    } catch (e: unknown) {
      // Cerrar el menú sin elegir no es un fallo.
      if (!(e instanceof Error && e.name === 'AbortError')) setFailed(true);
    }
  };
  return <button type="button" className="boton boton-secundario" onClick={share}><Share2 aria-hidden="true" size={22} />Otra app</button>;
}

/** El mensaje tal como va a salir, para leerlo o cambiarlo antes. Nada se envía desde aquí: lo envía cada uno en WhatsApp. */
export function MessagePreview({ text }: { text: string }) {
  // Si el partido cambia, el mensaje de antes ya no vale.
  const [edit, setEdit] = useState({ from: text, value: text });
  const value = edit.from === text ? edit.value : text;
  return (
    <details>
      <summary className="enlace inline-flex min-h-11 cursor-pointer items-center">Ver o cambiar el mensaje</summary>
      <div className="flex flex-col gap-3 pt-2">
        <label className="block">
          <span className="sr-only">Mensaje para compartir</span>
          <textarea className="campo" rows={6} value={value} onChange={(e) => setEdit({ from: text, value: e.target.value })} />
        </label>
        <WhatsappLink text={value}>Abrir WhatsApp con este mensaje</WhatsappLink>
      </div>
    </details>
  );
}

export function CopyLink({ url }: { url: string }) {
  const [failed, setFailed] = useState(false);
  const toast = useToast();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast('Enlace copiado.');
    } catch {
      setFailed(true);
    }
  };
  return (
    <>
      <button className="boton boton-secundario" onClick={copy}><Copy aria-hidden="true" size={22} />Copiar enlace</button>
      {failed && (
        <label className="col-span-full block">
          <span className="mb-1 block text-menor">No se ha podido copiar. Cópialo a mano:</span>
          <input className="campo" readOnly value={url} onFocus={(e) => e.target.select()} />
        </label>
      )}
    </>
  );
}
