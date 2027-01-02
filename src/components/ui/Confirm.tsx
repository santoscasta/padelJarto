'use client';
import { useState, type ReactNode } from 'react';
import type { Result } from '@/app/actions/run';
import { cn } from '@/lib/utils/cn';
import { ErrorText } from './Notice';
import { Sheet } from './Sheet';
import { useAct } from './useAct';

type Props = {
  open: boolean;
  onClose: () => void;
  title: string;
  /** De qué partido se habla. */
  about?: string;
  children?: ReactNode;
  yes: string;
  no: string;
  danger?: boolean;
  /** No se puede deshacer, aunque el botón no sea rojo. */
  irreversible?: boolean;
  disabled?: boolean;
  /** Pide un motivo de 5 a 200 caracteres. */
  reasonHint?: string;
  action: (reason: string) => Promise<Result>;
};

/** Hoja de confirmación: siempre dice qué va a pasar y tiene salida. */
export function Confirm({ open, onClose, title, about, children, yes, no, danger, irreversible, disabled, reasonHint, action }: Props) {
  const [reason, setReason] = useState('');
  const { run, pending, error, clear } = useAct();
  // Un Intro sin querer no debe confirmar algo que no se deshace. Si hay motivo, se empieza por escribirlo.
  const startAtNo = (danger || irreversible) && !reasonHint;
  const close = () => { clear(); setReason(''); onClose(); };
  return (
    <Sheet open={open} onClose={close} title={title}>
      <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); run(() => action(reason), close); }}>
        {about && <p className="cifras font-semibold">{about}</p>}
        {children}
        {reasonHint && (
          <label className="block">
            <span className="mb-1 block font-semibold">Motivo</span>
            <span className="mb-2 block text-menor text-tinta-suave">{reasonHint}</span>
            <textarea className="campo" rows={3} maxLength={200} required minLength={5} value={reason} onChange={(e) => setReason(e.target.value)} />
          </label>
        )}
        <ErrorText>{error}</ErrorText>
        <button className={cn('boton', danger ? 'boton-destruir' : 'boton-principal')} disabled={pending || disabled}>{pending ? 'Guardando…' : yes}</button>
        <button type="button" data-foco={startAtNo || undefined} className="boton boton-secundario" onClick={close}>{no}</button>
      </form>
    </Sheet>
  );
}
