import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { reviewContact } from '@/app/privacidad/info';
import { Plain } from '@/components/shell/Plain';
import { KeepInvite } from '@/components/welcome/Invite';
import { isCode } from '@/components/welcome/invite-store';
import { Banner } from '@/components/ui/Notice';
import { ToastProvider } from '@/components/ui/Toast';
import { canSendMail } from '@/lib/env';
import { requireViewer } from '@/lib/session';
import { AltaForm, type AltaValues } from './AltaForm';
import { Pending, Rejected, Suspended } from './States';

export const metadata: Metadata = { title: 'Alta' };

function splitName(full: string | null): Pick<AltaValues, 'firstName' | 'lastName'> {
  const [firstName = '', ...rest] = (full ?? '').trim().split(/\s+/);
  return { firstName, lastName: rest.join(' ') };
}

export default async function AltaPage({ searchParams }: PageProps<'/alta'>) {
  const { member: found, identity } = await requireViewer('/alta');
  // En la muestra se puede volver con una cuenta ya borrada: empieza de cero.
  const member = found?.status === 'borrado' ? null : found;
  const { enlace, corregir } = await searchParams;
  if (member?.status === 'aprobado') redirect(member.elo === null ? '/nivel' : '/app');
  const isNew = !member || (member.status === 'rechazado' && corregir === '1');

  return (
    <ToastProvider>
      <Plain session>
        {isCode(enlace) && member?.status !== 'suspendido' && <><KeepInvite who={identity.id} code={enlace} /><Banner>Cuando te aprueben, verás el partido al entrar desde este mismo dispositivo.</Banner></>}
        {isNew && (
          <>
            <h1 className="text-pagina">Date de alta</h1>
            <p>Comprobamos que eres socio antes de enseñarte partidos.</p>
            <AltaForm initial={member
              ? { firstName: member.firstName ?? '', lastName: member.lastName ?? '', memberNumber: member.memberNumber ?? '', gender: member.gender }
              : { ...splitName(identity.name), memberNumber: '', gender: null }} />
          </>
        )}
        {member?.status === 'pendiente' && <Pending member={member} byMail={canSendMail()} />}
        {member?.status === 'rechazado' && !isNew && <Rejected reason={member.reason} />}
        {member?.status === 'suspendido' && <Suspended member={member} contact={reviewContact()} />}
      </Plain>
    </ToastProvider>
  );
}
