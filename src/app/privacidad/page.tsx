import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Plain } from '@/components/shell/Plain';
import { Back } from '@/components/ui/Back';
import { Banner } from '@/components/ui/Notice';
import { privacyInfo } from './info';

export const metadata: Metadata = { title: 'Privacidad' };

const Part = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="flex flex-col gap-2"><h2 className="text-seccion">{title}</h2>{children}</section>
);

export default function PrivacyPage() {
  const { title, owner, contact, notice } = privacyInfo();
  return (
    <Plain>
      <Back href="/" />
      <h1 className="text-pagina">Privacidad</h1>
      {notice && <Banner tone="aviso">{notice}</Banner>}
      <p>Pádel Náutico es una iniciativa de socios para organizar partidos de pádel. Esto es lo que guarda y quién lo ve.</p>
      <Part title="Qué guardamos">
        <p>Tu nombre y apellidos, tu número de socio si lo das, el correo con el que entras, tu nivel, si juegas como mujer o como hombre, tus partidos y resultados, y tu foto si la subes.</p>
        <p>Si un administrador ajusta tu nivel, guardamos también el motivo. Lo lees en tu perfil, y los demás socios no lo ven.</p>
        <p>Guardamos la fecha en que aceptas esta política y dices que eres mayor de edad.</p>
        <p>Si un administrador o gestor hace un cambio que te afecta, como aprobar tu alta o suspender tu acceso, guardamos quién lo hizo, cuándo y el motivo si lo hay.</p>
        <p>Si activas los avisos, guardamos un identificador de tu dispositivo para enviártelos.</p>
        <p>También guardamos los días y horas que marcas en «Mi disponibilidad», qué avisos no quieres recibir y las listas de espera en las que estás.</p>
        <p>Guardamos tus compañeros, las invitaciones y si alguien indica que una persona no se presentó a un partido.</p>
        <p>Guardamos los mensajes que escribes a los demás jugadores de un partido.</p>
        <p>Si participas en un torneo o en la liga, guardamos tu pareja y vuestros resultados.</p>
        <p>No pedimos teléfono, fecha de nacimiento, DNI ni ubicación. No hay publicidad ni seguimiento de terceros.</p>
      </Part>
      <Part title="Quién lo ve">
        <ul className="list-disc space-y-2 pl-5">
          <li>Los socios aprobados ven tu nombre y la inicial de tu apellido, tu foto, tu nivel y cuántos partidos has jugado.</li>
          <li>Quienes juegan contigo ven además tus apellidos en ese partido.</li>
          <li>Los mensajes de un partido solo los ven en la app sus jugadores. Quien se une después ve también los anteriores. Los administradores no los ven, salvo que jueguen ese partido.</li>
          <li>Los administradores y gestores ven tu número de socio, si lo has dado, y tu correo para comprobar tu alta.</li>
          <li>El historial de cambios del equipo solo lo ve el superadministrador.</li>
          <li>Tu disponibilidad y tus compañeros solo los ves tú. En «Buscar compañeros», los demás solo ven cuánta gente hay, sin nombres, y solo cuando sois cuatro o más. A quien guardas no se lo decimos.</li>
          <li>Tus estadísticas y con quién más juegas solo los ves tú. Los administradores ven cifras del club, como cuántos partidos se juegan, sin nombres.</li>
          <li>Las ausencias solo las ven los administradores. No cambian tu nivel ni suspenden tu cuenta de forma automática. Puedes pedir las tuyas, o que se corrijan, en el contacto {contact ? 'de esta página' : 'que se publicará en esta página'}.</li>
          <li>Los socios ven las parejas y los resultados de los torneos y la liga.</li>
          <li>Quien no es socio aprobado no ve nada de ti. Si alguien comparte el enlace de un partido, la vista previa dice cuándo es, las condiciones, la pista, qué plazas quedan libres, y las iniciales y el nivel de quienes juegan, sin nombres ni fotos.</li>
        </ul>
      </Part>
      <Part title="Para qué lo usamos">
        <p>Para comprobar que eres socio, proponerte partidos de tu nivel y avisarte de los cambios. Si te vas, para preguntarte el motivo y mejorar. Nada más.</p>
      </Part>
      <Part title="Cuánto tiempo">
        <p>Una solicitud rechazada y no corregida se borra a los 90 días. Los avisos, también a los 90 días. La disponibilidad se borra 90 días después de apagarla; los días de «Esta semana», cuando pasan; las invitaciones y los mensajes, 30 días después del partido; las ausencias, a los 180 días; y el historial de cambios del equipo, al año. El resto, mientras tengas cuenta.</p>
        <p>Antes de algunas actualizaciones hacemos una copia de seguridad, que se borra a los 7 días.</p>
      </Part>
      <Part title="Cómo borrarlo">
        <p>En tu perfil, «Borrar mi cuenta» elimina tus datos y tu acceso, también de las copias de seguridad que guarda la app. En los partidos, torneos y ligas ya jugados aparecerás como «Socio dado de baja».</p>
        <p>Si recibes nuestros correos, al borrar la cuenta te mandamos uno más para preguntarte por qué te vas. Borramos tu dirección en cuanto sale, o al día siguiente si no se puede enviar. Contestar es opcional. La respuesta se guarda sin tu nombre ni tu correo, la leen los administradores y gestores, y se borra al año.</p>
      </Part>
      <Part title="Dónde está">
        <p>La app y sus datos están en Railway, en servidores de Europa. Se entra con Google, y los correos se envían con Resend. Usamos solo las cookies necesarias para mantener tu sesión. Si llegas con el enlace de un partido y aún no tienes acceso, tu navegador recuerda ese enlace unos días para enseñártelo cuando entres.</p>
        <p>Los avisos en el móvil pasan, cifrados, por el servicio de Apple, Google o Mozilla, según tu dispositivo.</p>
      </Part>
      {title && (
        <Part title={title}>
          {owner && <p>{contact && 'Responsable: '}{owner}</p>}
          {contact && <p>{owner && 'Contacto: '}{contact}</p>}
        </Part>
      )}
    </Plain>
  );
}
