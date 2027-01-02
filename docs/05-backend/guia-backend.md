# Guía de backend

El servidor es parte de la app de Next.js. No hay API pública: la interfaz llama a **acciones de servidor**.

## De la pantalla a la base de datos

| Paso | Archivo | Responsabilidad |
|---|---|---|
| 1 | `src/app/actions/*.ts` | Validar la entrada con Zod |
| 2 | `src/app/actions/run.ts` | Sesión, permiso, límite de uso y errores |
| 3 | `src/lib/service/*.ts` | Leer, poner al día, aplicar y guardar |
| 4 | `src/lib/domain/*.ts` | Decidir |
| 5 | `src/lib/store/*.ts` | Guardar |

## Acciones

Toda acción pasa por una de estas tres funciones:

| Función | Quién puede |
|---|---|
| `asViewer` | Cualquiera con sesión |
| `asMember` | Socio aprobado |
| `asStaff(permiso)` | Socio aprobado cuyo cargo da ese permiso |

Las tres aplican un límite de **30 cambios por minuto y persona**, convierten los errores en un texto para la persona y,
después de responder, vacían las colas de avisos.

`asStaff` exige además que cada acción diga qué ha cambiado, si ha cambiado algo, y lo guarda en el historial. Si el historial falla, el cambio se
conserva y queda en el registro.

Las de entrar y salir (`session.ts`) son la excepción, porque aún no hay sesión o se está cerrando. También la del motivo de
la baja (`farewell.ts`): quien contesta ya no tiene cuenta.

El inventario completo está en [Acciones de servidor](acciones-de-servidor.md).

## Errores

| Error | Cuándo | Qué ve la persona |
|---|---|---|
| `RuleError` | Una regla lo impide | El motivo |
| `FormError` | Datos mal escritos | El error junto a cada campo |
| `NotFoundError` | No existe o no lo puede ver | El mismo texto en ambos casos |
| `ZodError` | Entrada que la interfaz no envía | «No se ha guardado. Inténtalo otra vez.» |
| Cualquier otro | Fallo inesperado | Lo mismo, y queda en el registro |

Los textos de `RuleError` los lee un socio: escríbelos para esa persona.

## Servicios

| Archivo | Casos de uso |
|---|---|
| `matches.ts` | Crear, unirse, pista, cancelar y resultado. También `command` y `settleDue` |
| `seats.ts` | Lista de espera, invitaciones y repetir |
| `social.ts` | «Mis alertas», compañeros, silencios y ausencias |
| `wishes.ts` | «Buscar compañeros» y sus propuestas |
| `chat.ts` | Mensajes |
| `members.ts` | Alta, nivel, cuenta y administración de socios |
| `competitions.ts` | Poner al día y guardar competiciones |
| `competition-admin.ts`, `pairs.ts`, `fixtures.ts` | Dirigirlas, parejas y cruces |
| `mail.ts`, `welcome.ts`, `push.ts` | Envíos |
| `farewell.ts` | Motivo de la baja |
| `shared.ts` | Qué partido abre un enlace y si lleva pase |
| `health.ts` | Estado de la app, para la vigilancia |

Reciben `Deps`: el almacén, la hora y los correos de los superadministradores. Las pruebas les pasan los suyos.

## El corazón: `command`

`command` (`src/lib/service/matches.ts`) es el camino de cualquier cambio en un partido:

1. Lee el partido.
2. Aplica los plazos vencidos.
3. Ejecuta la orden del dominio.
4. Guarda con la versión leída.
5. Si hubo conflicto, vuelve al paso 1, hasta 5 intentos en total.

`update`, en `competitions.ts`, hace lo mismo con una competición.

`inTurn` pone en fila operaciones de la misma clave, por ejemplo las invitaciones de una persona, para que el límite diario
se cuente bien. **Solo vale con un servidor.**

## Plazos y tarea programada

| Qué | Dónde |
|---|---|
| Qué le pasa a un partido y cuándo | `src/lib/domain/advance.ts` |
| Lo mismo para una competición | `src/lib/domain/competition/advance.ts` |
| Poner al día todo lo vencido | `settleDue` |
| Lanzarlo cada 5 minutos | `src/instrumentation.ts`, solo en Railway |
| La ruta que se llama | `GET /api/cron/plazos` |

La tarea, en este orden: pone al día los plazos, avisa a quien quería jugar, borra lo caducado, envía correos y avisos, y
apunta que ha pasado. Un partido que falla no detiene a los demás. `/api/salud` mira esa última marca.

## Añadir una acción

1. Escribe la prueba de la regla en `src/lib/domain/__tests__`.
2. Escribe la regla como función pura.
3. Añade el caso de uso en `src/lib/service`, con su prueba sobre `MemoryStore`.
4. Si hace falta guardar algo nuevo, sigue [Base de datos](base-de-datos.md).
5. Crea la acción: valida con Zod y usa `asMember` o `asStaff`. Si es de administración, añade su tipo a `AdminAction`.
6. Actualiza el inventario de acciones.

## Convenciones

- Los datos son inmutables: se devuelve una copia.
- Las horas son instantes en milisegundos; los días, `AAAA-MM-DD` de Madrid. Usa `src/lib/domain/time.ts`.
- Nada de `Date.now()` en `domain` ni en `service`: usa `deps.now()`.
- En el registro no se escriben nombres, correos ni direcciones de dispositivos.
