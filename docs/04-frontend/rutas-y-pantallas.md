# Rutas y pantallas

**Acceso:** *Público*, sin sesión · *Sesión*, con Google · *Socio*, alta aprobada · *Equipo*, con cargo.

## Pantallas

| Ruta | Pantalla | Acceso |
|---|---|---|
| `/` | Lleva a `/app` o a `/login` | Público |
| `/login` | Entrada | Público |
| `/privacidad` | Privacidad | Público |
| `/offline` | Sin conexión | Público |
| `/p/[codigo]` | Enlace compartido, con el código de quien juega o el identificador del partido. Sin ser socio solo se ve la vista previa | Público |
| `/baja/[id]` | Decir por qué se ha borrado la cuenta | Público, con el enlace del correo. Una vez, 30 días |
| `/alta` | Solicitud y su estado | Sesión |
| `/nivel` | Cuestionario | Sesión, con la solicitud ya enviada |
| `/app` | Inicio: próximo partido, tareas y partidos por día | Socio |
| `/app/partidos/nuevo` | Crear o repetir un partido | Socio. Sin nivel, pide antes el cuestionario |
| `/app/partidos/[id]` | Ficha del partido | Socio que puede verlo |
| `/app/partidos/[id]/resultado` | Apuntar o corregir el resultado | Jugador |
| `/app/mis-partidos` | Tareas, próximos, en espera y jugados | Socio |
| `/app/avisame` | «Mis alertas»: cuándo le viene bien jugar | Socio |
| `/app/quiero` | «Buscar compañeros»: días libres y propuestas | Socio |
| `/app/avisos` | Avisos | Socio |
| `/app/companeros` | Compañeros e invitaciones silenciadas | Socio |
| `/app/competiciones` | Torneos y liga | Socio |
| `/app/competiciones/[id]` | Una competición | Socio |
| `/app/competiciones/[id]/cruces/[cruce]` | Un cruce | Socio |
| `/app/competiciones/[id]/pareja/[codigo]` | Aceptar ser pareja por enlace | Socio |
| `/app/perfil` | Perfil, nivel y ajustes | Socio |
| `/app/perfil/editar` | Foto y tipo de partido | Socio |
| `/app/socios/[id]` | Perfil de otra persona | Socio |
| `/app/admin` | Administración, por secciones | Equipo |

## Secciones de Administración

`/app/admin?seccion=…`. Cada cargo ve solo las suyas.

| Sección | Permiso |
|---|---|
| `resumen` | `socios` |
| `indicadores` | `socios` |
| `solicitudes` | `altas` |
| `resultados` | `resultados` |
| `socios` | `socios` |
| `equipo` | `cargos` |
| `competiciones` | `torneos` |
| `horas` | `horas` |
| `historial` | `cargos` |

## Rutas sin pantalla

| Ruta | Qué hace | Acceso |
|---|---|---|
| `GET /auth/callback` | Vuelta de Google: abre la sesión | Público, con intento válido |
| `GET /p/[codigo]/imagen` | La vista previa del partido, en PNG | Público, con enlace válido y límite de uso |
| `GET /app/foto/[id]` | Foto de un socio | Socio |
| `GET /app/avisos/[id]` | Marca un aviso leído y abre su pantalla | Socio |
| `GET /app/partidos/[id]/calendario` | El partido en un archivo `.ics` | Jugador, mientras está por jugar |
| `GET /api/cron/plazos` | Plazos, envíos y limpieza | Con `CRON_SECRET` |
| `GET /api/salud` | Si la app funciona: 200 o 503, y qué parte falla | Público |

## Parámetros de la dirección

| Parámetro | Dónde | Significado |
|---|---|---|
| `dia` | `/app`, crear | Día elegido, `AAAA-MM-DD` |
| `todos=1` | `/app` | Incluye los partidos que no encajan |
| `c` | Ficha | Código del enlace. Abre uno privado y, en uno abierto, salta el nivel |
| `de` | Varias | De dónde se viene, para «Volver» |
| `tarea` | Ficha | Tarea que hay que enseñar primero |
| `repetir` | Crear | Partido que se repite |
| `enlace` | `/alta` | Código del partido al que invitaron, para conservarlo |
| `next` | `/login` | Adónde ir después. Solo rutas internas |

## Redirecciones

Las direcciones de la versión anterior y los dominios antiguos llevan a la app actual. Están en `next.config.ts`.
