# Privacidad

El texto para los socios está en `/privacidad` (`src/app/privacidad/page.tsx`). Este documento es la referencia técnica.

> Lo ha redactado el equipo y **no lo ha revisado un profesional del derecho.** No equivale a un registro de actividades de
> tratamiento ni a una evaluación legal.

## Datos y para qué

| Dato | Para qué | Quién lo ve |
|---|---|---|
| Nombre y apellidos | Saber con quién se juega | Los socios, nombre e inicial; quienes juegan contigo, completo, y el equipo en Administración |
| Número de socio (opcional) | Comprobar el alta | La persona y el equipo |
| Correo | Entrar y avisar | La persona y el equipo |
| Mujer, hombre o sin decir | Partidos femeninos, masculinos y mixtos | La persona. Se puede deducir al apuntarse a uno de esos partidos o cuando un compañero la invita. Los administradores ven totales |
| Nivel y su historial | Proponer partidos parejos | Socios, el nivel; el cambio de cada partido, sus cuatro jugadores; el historial completo, la persona |
| Motivo de un ajuste de nivel | Explicarlo | La persona. Ninguna pantalla lo enseña después al equipo |
| Foto (opcional) | Reconocerse | Socios |
| Partidos y resultados | Organizar y calcular el nivel | Según el partido |
| Iniciales y nivel en la vista previa de un partido abierto | Que se entienda el enlace de un partido | Cualquiera que reciba el enlace, hasta que empieza. Sin nombres ni fotos |
| Mensajes | Hablar entre jugadores | Solo los jugadores de ese partido |
| Disponibilidad y compañeros | Avisar e invitar | Solo la persona |
| Días de «Buscar compañeros» | Juntar a cuatro | Solo la persona. Los demás ven cuánta gente hay, sin nombres |
| Cuándo se aceptó la privacidad y se declaró la mayoría de edad | Poder demostrarlo | Ninguna pantalla lo enseña |
| Cambios del equipo que afectan a una persona | Saber quién hizo qué | El superadministrador |
| Motivo de la baja (opcional) | Mejorar | Quien ve el resumen, sin nombre y solo con el mes |
| Ausencias | Detectar repeticiones | Administradores, salvo las suyas; quien la marca ve la que ha marcado |
| Dispositivo | Enviar avisos | Nadie |
| Invitación pendiente | Enseñar el partido cuando se tenga acceso | Nadie: se queda en el navegador, 8 días como mucho |

**No se piden** teléfono, fecha de nacimiento, documento de identidad ni ubicación. No hay publicidad, analítica ni
seguimiento.

## Cuánto se guarda

Lo aplica `club_purge`, desde la tarea de plazos.

| Dato | Plazo |
|---|---|
| Avisos | 90 días |
| Disponibilidad apagada | 90 días |
| Invitaciones y mensajes | 30 días después del partido |
| Días de «Buscar compañeros» | Hasta que pasan |
| Historial del equipo | 365 días |
| Motivo de la baja | 365 días |
| Correo de quien se ha ido | Hasta que sale el último correo, o un día como mucho |
| Ausencias | 180 días |
| Solicitud rechazada sin corregir | 90 días |
| Entrada con Google sin pedir el alta | 90 días, cuando ya no queda ninguna sesión abierta |
| Sesión | 90 días. Al usar la app vuelve a 90 cuando le quedan menos de 60 |
| Copia previa a una migración | 7 días |
| Lo demás | Hasta borrar la cuenta |

## Borrar la cuenta

Cada persona lo hace en su perfil. `club_forget`:

- borra su correo, foto, mensajes, avisos, dispositivos, listas, ausencias, cambios de nivel y lo que el historial dice de ella;
- hace lo mismo en las copias internas;
- quita el acceso;
- deja «Socio dado de baja» en los partidos y competiciones ya jugados, para no falsear los de los demás.

**No se puede deshacer.** En las copias quedan, sin nombre, el cargo y la fecha en que aceptó la privacidad, hasta que la copia
caduca a los 7 días.

Si recibía correos, se le manda uno último para preguntarle por qué se va. La respuesta se guarda sin nada que lleve a la
persona y **no se usa para averiguar quién se fue**.

## Terceros

| Proveedor | Qué recibe |
|---|---|
| Railway | Aloja la app y la base, en Europa |
| Google | Que la persona entra en la app |
| Resend | Dirección de correo y texto del aviso |
| Servicio de avisos del móvil | Un mensaje cifrado, sin nombres en el texto |

## Derechos de las personas

| Petición | Cómo se atiende hoy |
|---|---|
| Ver mis datos | Perfil. Lo demás, por el contacto de Privacidad |
| Corregirlos | Un administrador corrige nombre y número |
| Borrarlos | En el perfil, sin pedir permiso |
| Ver o corregir mis ausencias | Por el contacto de Privacidad |
| Llevármelos | No hay descarga automática |

## Pendiente

- Revisión legal del texto y de los contratos con proveedores.
- Decidir la política para menores: hoy la solicitud exige declarar la mayoría de edad.
- Descarga de los datos propios.
