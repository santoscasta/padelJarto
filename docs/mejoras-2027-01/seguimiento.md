# Mejoras de producto: seguimiento

Rama `feat/mejoras-producto`, **sin desplegar**. Las capturas de cada fase no están en git por su peso; queda una de [antes y después](capturas/antes-despues.jpg). Última revisión: 2 de enero de 2027.

Estados: **V** implementado y verificado · **S** implementado sin verificar del todo · **E** ya existía y era correcto · **B** bloqueado o pendiente de decisión.

## Fase 1 · Confianza, privacidad y tareas esenciales

| Requisito | Prio. | Al empezar | Ahora | Prueba |
|---|---|---|---|---|
| 1.1 Jugadores y pista por separado | P0 | Con fricción: un grupo lleno sin pista se confundía con listo | V | `situation.test.ts`, `redesign.test.ts`, e2e «pista» |
| 1.1 Quién reserva y desde cuándo | P0 | Con fricción | V | `situation.test.ts` |
| 1.1 Última plaza con dos solicitudes | P0 | E | V | e2e «última plaza» |
| 1.2 Apellidos en partidos ajenos | P0 | La ficha no aplicaba el mismo criterio que la política | V | `partidos/[id]/__tests__/privacy.test.tsx` |
| 1.2 «Gestionar partido» aparte y confirmación con partido y fecha | P0 | Ausente | V | e2e «condiciones», capturas |
| 1.3 Día sin coincidencias | P1 | Con fricción: solo decía que no había | V | `misfit.test.ts`, `day.test.tsx` |
| 1.3 Ocho fechas alcanzables con botones | P1 | Solo con gesto | V | capturas a 320 px |
| 1.4 Nombres largos y repetidos en la pista | P1 | Con cortes | V | `redesign.test.ts` |
| 1.4 «Inicio» en la navegación | P1 | «Partidos» | V | `nav.test.ts` |
| 1.5 «Mi disponibilidad», dos modos | P1 | Dos pantallas sin relación | V | pruebas de `availability`, `wishes.test.ts` |

## Fase 2 · Organización, participación y captación

| Requisito | Prio. | Al empezar | Ahora | Prueba |
|---|---|---|---|---|
| 2.1 Crear en cuatro bloques, con el efecto de «Puntuable» y quién entra en uno privado | P1 | Con fricción | V | capturas, e2e |
| 2.1 Repetir: fecha obligatoria e invitados a elegir | P1 | Con fricción: proponía día e invitaba a todos | V | `social.test.ts`, e2e «repetir» |
| 2.2 Mensaje de WhatsApp, previsualización y edición | P1 | Con fricción: texto corto y sin editar | V | `view.test.ts`, capturas |
| 2.2 Vista previa genérica en privados | P1 | Contaba día, hora y pista | V | `preview.test.ts`, e2e «invitación» |
| 2.3 Recuentos sin señalar a nadie | P1 | Decía «1» o «2 personas» | V | `wishes.test.ts` |
| 2.3 Dos propuestas a la vez, retirada de una persona | P1 | E | V | `wishes.test.ts` |
| 2.4 Nivel con un decimal y «n de 10 partidos puntuables» | P1 | Mezclaba uno y dos decimales | V | `view.test.ts`, capturas |
| 2.4 Portada y «Cómo funciona» | P1 | Sin explicación | V | capturas, axe |
| 2.4 Conservar la invitación mientras se aprueba el alta | P1 | Ausente: pedía volver a abrir el enlace | V | `invite-store.test.ts`, e2e «invitación» |
| 2.5 Torneos: vacío con salida y gestión aparte | P2 | Con fricción | S: el vacío no se ha visto en pantalla, la muestra siempre tiene torneos | revisión de código |
| 2.5 Plantillas de difusión | P2 | Ausente | V, sin publicar | `plantillas-difusion.md` |

## Fase 3 · Fidelización y medición

| Requisito | Prio. | Al empezar | Ahora | Prueba |
|---|---|---|---|---|
| 3.1 Indicadores con periodo, comparación y definición | P1 | Solo recuentos a 30 y 90 días | V | `indicators.test.ts`, `stats.test.ts` en memoria y Postgres |
| 3.1 Abandono de la entrada con Google | P1 | No medible | B: sin seguimiento no hay dato fiable | — |
| 3.2 Mes personal y parejas habituales | P2 | Había estadísticas y evolución | V | `month.test.ts` |
| 3.2 Resumen semanal | P2 | Ausente | Descartado el 2 de enero de 2027 por decisión del responsable del producto | — |
| 3.3 Reto mensual | P2 | Ausente | Descartado el 2 de enero de 2027 por decisión del responsable del producto | — |
| 3.3 Reconocimientos privados del mes | P2 | Ausente | V | `month.test.ts` |
| 3.3 Cruces en la agenda personal | P2 | E | E | capturas |

Cada indicador explica en pantalla, en «Qué cuenta», su numerador, denominador y exclusiones. Todos usan la hora de Madrid y semanas completas de lunes a domingo. Con menos de cinco casos no hay porcentaje. La muestra usa su propio almacén en memoria: nunca se mezcla con datos reales.

## Comprobaciones

| | Antes | Después |
|---|---|---|
| Pruebas | 831 | 883, todas bien |
| Cobertura de líneas | 97,51 % | 97,52 % |
| Recorridos e2e | 7 | 10, todos bien |
| Tipos, lint y compilación | Lint fallaba por carpetas de otros árboles de trabajo | Sin errores |

- **Navegador:** Edge 159 real, 13 pantallas a 320, 390, 430, 768, 1440 y 1920 px, y a 720 px como equivalente al zoom del 200 %. Sin desbordes ni errores de consola.
- **Accesibilidad:** axe (WCAG 2.0 a 2.2, A y AA) a 390 y 1440 px sin fallos; se comprobó que la herramienta detecta errores puestos a propósito. 30 pulsaciones de tabulador por pantalla a 390 px sin foco bajo la barra. No se ha probado con un lector de pantalla.
- **Red:** sin conexión conserva lo introducido y avisa; con red lenta, una doble pulsación envía una vez.
- **Safari / WebKit móvil: no comprobado.** El simulador no llegó a responder.
- **No hay pruebas con personas:** las tareas de abajo son recorridos hechos por el equipo.

Rendimiento en laboratorio (servidor local, 390 px, mediana de tres cargas). Las diferencias de milisegundos entran en el ruido.

| Pantalla | JS antes → después | Primer pintado |
|---|---|---|
| Inicio | 153 → 156 KB | 48 → 60 ms |
| Crear | 161 → 162 KB | 40 → 64 ms |
| Buscar compañeros | 155 → 156 KB | 32 → 36 ms |
| Perfil | 156 → 156 KB | 52 → 56 ms |
| Acceso | 145 → 150 KB | 32 → 36 ms |

Los indicadores solo se calculan al abrir su pestaña.

## Prueba de tareas

| Tarea | Antes | Ahora | Fricción que queda |
|---|---|---|---|
| Quiero jugar esta semana | Buscar la opción al final de Inicio | «Buscar compañeros» arriba, un toque | Hace falta que otras tres personas marquen la misma franja |
| Me toca reservar | La tarea solo destacaba si era del próximo partido | Destacada en Inicio, con enlace y «Apuntar pista» aparte | La pista se apunta a mano: el club no ofrece conexión |
| Falta un jugador | Compartir un texto sin previsualizar | «Buscar al cuarto por WhatsApp», con mensaje editable | Quien recibe el enlace necesita acceso |
| He recibido una invitación | Si no tenías acceso, perdías el partido | Se guarda y sale en Inicio al aprobarte | Solo en el mismo dispositivo; el partido puede haberse llenado |

## Diferencias entre la auditoría y el producto

- La ficha de un partido ajeno enseña nombres cortos a todo el mundo, también a la administración, como dice la política.
- En «Resultados por revisar» la administración sigue viendo apellidos. Se mantiene para identificar a quienes discrepan; la política no lo dice expresamente (ver decisiones).
- El umbral del nivel provisional es de diez partidos puntuables, como suponía el documento.

## Migración, activación y vuelta atrás

- **Migración:** ninguna. El contador de plazas cubiertas por la lista de espera va dentro de los datos del partido.
- **Configuración:** ninguna variable nueva ni dependencia nueva.
- **Volver atrás:** publicar la versión anterior. No hay nada que deshacer en la base de datos.
- **Al publicar:** poner la fecha real en la entrada de Novedades (`src/lib/view/news.ts`).

## Decisiones pendientes

1. **Iniciales y nivel en la imagen de los partidos abiertos.** Se mantienen, porque la política publicada lo explica. El documento pide no poner datos personales en metadatos públicos: quitarlas sería lo más estricto.
2. **Apellidos en «Resultados por revisar».** Mantenerlos y decirlo en la política, o quitarlos.
3. **Recuentos de «Buscar compañeros».** El mínimo actual son tres personas más. Subirlo protege más y avisa más tarde.
