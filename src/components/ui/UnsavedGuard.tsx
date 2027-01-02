'use client';
import { useEffect, useRef, useState } from 'react';
import { Sheet } from './Sheet';

/** El enlace de esta misma pestaña que se ha pulsado, si lleva a otra pantalla. */
function leavingLink(e: MouseEvent): HTMLAnchorElement | null {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return null;
  const link = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
  if (!link || link.target === '_blank') return null;
  return link.origin === location.origin && link.pathname === location.pathname ? null : link;
}

/** Con cambios sin guardar, pregunta antes de salir por un enlace o de cerrar la pestaña. */
export function UnsavedGuard({ dirty }: { dirty: boolean }) {
  const [link, setLink] = useState<HTMLAnchorElement | null>(null);
  const leaving = useRef(false);
  useEffect(() => {
    if (!dirty) return;
    const click = (e: MouseEvent) => {
      const next = leaving.current ? null : leavingLink(e);
      if (!next) return;
      e.preventDefault();
      e.stopPropagation();
      setLink(next);
    };
    const unload = (e: BeforeUnloadEvent) => { if (!leaving.current) e.preventDefault(); };
    document.addEventListener('click', click, true);
    window.addEventListener('beforeunload', unload);
    return () => {
      document.removeEventListener('click', click, true);
      window.removeEventListener('beforeunload', unload);
    };
  }, [dirty]);
  const leave = () => {
    leaving.current = true;
    setLink(null);
    // Se repite el mismo toque, para que «volver» siga volviendo adonde tocaba.
    link?.click();
    leaving.current = false;
  };
  return (
    <Sheet open={link !== null} onClose={() => setLink(null)} title="Tienes cambios sin guardar">
      <p>Si sales ahora, se pierden.</p>
      <button type="button" data-foco className="boton boton-principal" onClick={() => setLink(null)}>Seguir aquí</button>
      <button type="button" className="boton boton-secundario" onClick={leave}>Salir sin guardar</button>
    </Sheet>
  );
}
