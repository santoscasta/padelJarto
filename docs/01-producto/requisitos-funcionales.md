# Requisitos funcionales

Lista de lo que la app hace hoy. Cada requisito tiene un identificador para citarlo en tareas, pruebas y cambios.
Las reglas y los plazos exactos están en [Reglas de negocio](reglas-de-negocio.md).

**Estado:** todos los de esta página están construidos. Lo que falta está en la [hoja de ruta](hoja-de-ruta.md).

## Acceso y alta

| ID | Requisito | Código principal |
|---|---|---|
| RF-01 | Entrar con una cuenta de Google verificada | `src/lib/auth/google.ts` |
| RF-02 | Pedir el alta con nombre, apellidos, número de socio opcional, tipo de partido, mayoría de edad y privacidad | `src/app/alta` |
| RF-03 | Ver el estado de la solicitud y corregirla si se rechaza | `src/app/alta` |
| RF-04 | Contestar cinco preguntas para obtener el nivel inicial | `src/app/nivel` |
| RF-05 | Avisar a quien abre la web dentro de otra app, donde Google puede bloquear la entrada | `src/components/login/OpenOutside.tsx` |
| RF-06 | Conservar la invitación a un partido hasta tener acceso, en el mismo dispositivo | `src/components/welcome` |

## Partidos

| ID | Requisito | Código principal |
|---|---|---|
| RF-10 | Ver los partidos de hoy a siete días y cuáles encajan | `src/app/app/page.tsx` |
| RF-11 | Crear un partido abierto o privado, con nivel, tipo y amistoso | `src/app/app/partidos/nuevo` |
| RF-12 | Unirse eligiendo plaza, cambiar de plaza y darse de baja | `src/lib/domain/commands.ts` |
| RF-13 | Compartir un partido con un enlace cuya vista previa enseña la pista, sin nombres ni fotos, y añadirlo al calendario | `src/app/p/[codigo]`, `src/lib/view/preview.ts`, `match-ics.ts` |
| RF-14 | Cambiar la hora, abrir a todos o cancelar, si se es organizador | `src/lib/domain/commands.ts` |
| RF-15 | Encargarse de reservar y apuntar la pista y su titular | `src/lib/domain/commands.ts` |
| RF-16 | Repetir un partido jugado, con día nuevo, e invitar a quien se elija de los otros tres | `src/lib/service/seats.ts` |
| RF-17 | Escribir mensajes a los jugadores del partido | `src/lib/service/chat.ts` |
| RF-18 | Cambiar el nivel, quién juega y si es amistoso, si se es organizador | `src/lib/domain/conditions.ts` |
| RF-19 | Cambiar las posiciones y las parejas hasta que se apunta el resultado | `src/lib/domain/positions.ts` |

## Completar los cuatro

| ID | Requisito | Código principal |
|---|---|---|
| RF-20 | Apuntarse a la lista de espera y recibir la plaza por turno | `src/lib/domain/waitlist.ts` |
| RF-21 | Guardar compañeros e invitarlos, a ellos o a otra gente con la que se ha jugado | `src/lib/service/social.ts`, `seats.ts` |
| RF-22 | Rechazar una invitación o silenciar a quien invita | `src/lib/service/seats.ts` |
| RF-23 | Marcar cuándo viene bien jugar y recibir un aviso si sale un partido | `src/lib/domain/availability.ts` |
| RF-24 | Marcar días sueltos en «Buscar compañeros» y proponer un partido cuando hay gente | `src/lib/service/wishes.ts` |
| RF-25 | Unirse en pareja: se entra y se guarda la plaza de al lado | `src/lib/domain/commands.ts` |
| RF-26 | Ver por separado si falta gente y si hay pista, quién reserva y desde cuándo | `src/lib/view/situation.ts` |

## Resultado y nivel

| ID | Requisito | Código principal |
|---|---|---|
| RF-30 | Apuntar el resultado y las parejas | `src/lib/domain/result-commands.ts` |
| RF-31 | Confirmarlo, proponer otro o llevarlo a revisión | `src/lib/domain/result-commands.ts` |
| RF-32 | Mover el nivel una sola vez al cerrarse | `src/lib/domain/rating.ts` |
| RF-33 | Ver el historial del nivel, con los ajustes y su motivo | `src/app/app/perfil` |
| RF-34 | Indicar que alguien no se presentó | `src/lib/domain/absences.ts` |
| RF-35 | Leer por qué ha cambiado el nivel tras cada resultado | `src/lib/view/level-why.ts` |
| RF-36 | Ver las estadísticas propias | `src/lib/view/my-stats.ts` |
| RF-37 | Ver lo hecho en el mes y las parejas habituales, en privado | `src/lib/view/month.ts` |

## Torneos y liga

| ID | Requisito | Código principal |
|---|---|---|
| RF-40 | Inscribirse en pareja con un compañero o por enlace | `src/lib/domain/competition/register.ts` |
| RF-41 | Generar grupos o cuadro por nivel | `src/lib/domain/competition/draw.ts` |
| RF-42 | Proponer fecha para un cruce y contestarla | `src/lib/service/fixtures.ts` |
| RF-43 | Ver la clasificación o el cuadro | `src/components/competition` |
| RF-44 | Resolver cruces sin jugar y retiradas | `src/lib/domain/competition` |

## Avisos

| ID | Requisito | Código principal |
|---|---|---|
| RF-50 | Ver los avisos en la app, con lo que pide respuesta primero | `src/app/app/avisos` |
| RF-51 | Activar avisos en el móvil por dispositivo y probarlos | `src/lib/service/push.ts` |
| RF-52 | Recibir avisos por correo y poder apagarlos | `src/lib/service/mail.ts` |
| RF-53 | Recibir un correo de bienvenida al aprobarse el alta | `src/lib/service/welcome.ts` |
| RF-54 | Elegir si llegan las invitaciones, los mensajes y los recordatorios | `src/lib/domain/notice-topic.ts` |
| RF-55 | Leer las novedades de la app, con lo de administración según el cargo | `src/lib/view/news.ts` |

## Cuenta

| ID | Requisito | Código principal |
|---|---|---|
| RF-60 | Cambiar la foto y el tipo de partido | `src/app/app/perfil/editar` |
| RF-61 | Borrar la cuenta y los datos personales | `club_forget`, en `db/migrations` |
| RF-62 | Leer la política de privacidad sin entrar | `src/app/privacidad` |
| RF-63 | Contar, sin nombre, por qué se borra la cuenta | `src/lib/service/farewell.ts` |

## Administración

| ID | Requisito | Permiso |
|---|---|---|
| RF-70 | Ver el resumen del club en números agregados y por qué se va la gente | `socios` |
| RF-71 | Aprobar o rechazar altas; comparar números repetidos | `altas` |
| RF-72 | Decidir resultados en disputa | `resultados` |
| RF-73 | Buscar, corregir, suspender y readmitir socios; ajustar niveles; revisar ausencias | `socios` |
| RF-74 | Cancelar partidos y quitar jugadores, con motivo | `partidos` |
| RF-75 | Crear y dirigir torneos y liga | `torneos` |
| RF-76 | Configurar las horas de los turnos | `horas` |
| RF-77 | Dar y quitar cargos | `cargos` |
| RF-78 | Ver el historial de lo que hace el equipo | `cargos` |
| RF-79 | Ver los indicadores por semanas, comparados con el periodo anterior | `socios` |

## Criterios de aceptación

Los criterios detallados se escribieron con cada diseño y siguen siendo la referencia:

- [Diseño base, §8](../superpowers/specs/2026-12-24-club-nautico-design.md): 24 criterios.
- [Mejoras](../superpowers/specs/2026-12-24-pala-mejoras-design.md): 35 criterios.
- [Mejoras de enero](../superpowers/specs/2027-01-01-mejoras-enero-design.md): reglas de cada mejora.

Si un diseño antiguo y estos documentos no coinciden, manda el código, y se corrige el documento.
