# Hoja de ruta y decisiones abiertas

No hay fechas comprometidas. El orden es una propuesta y lo decide Producto.

## Entregado

| Bloque | Diseño |
|---|---|
| Base: alta, nivel, partidos, pista, resultado y administración | [2026-12-24](../superpowers/specs/2026-12-24-club-nautico-design.md) |
| Avisos en el móvil, espera, compañeros, ausencias, torneos y liga | [2026-12-24, mejoras](../superpowers/specs/2026-12-24-pala-mejoras-design.md) |
| Amistosos, mixtos y ajuste de nivel | [2026-12-29](../superpowers/specs/2026-12-29-pala-amistosos-mixtos-nivel-design.md) |
| Rediseño de la experiencia | [2026-12-30](../superpowers/specs/2026-12-30-rediseno-ux-design.md) |
| Revisión de UX de la web completa | [2026-12-30, revisión](../superpowers/specs/2026-12-30-revision-ux-web-completa-design.md) |
| Mensajes del partido | [Chat del partido](../diseño/chat-partido.md) |
| Resumen del club en Administración | [2026-12-31](../superpowers/specs/2026-12-31-analisis-admin-design.md) |
| Reintento de envíos, historial del equipo y copias sin cuentas borradas | Sin diseño aparte |
| Motivo de la baja y ventana de novedades | Sin diseño aparte |
| «Quiero jugar», unirse en pareja, cambiar condiciones y posiciones, calendario, estadísticas y vigilancia | [2027-01-01](../superpowers/specs/2027-01-01-mejoras-enero-design.md) |
| Jugadores y pista por separado, disponibilidad, repetir, portada e indicadores | [Mejoras de enero de 2027](../mejoras-2027-01/seguimiento.md) |

## Decisiones abiertas

| Decisión | Quién decide | Por qué importa |
|---|---|---|
| Visto bueno del club a la app y a sus torneos | Club y Producto | Se dirige a sus socios y cita sus normas |
| Perfiles de menores a cargo de un adulto | Producto, con asesoría legal | La app dice dónde y cuándo está una persona |
| Si varias personas pueden compartir número de socio | Club | Hoy se compara a mano |
| A quién reclama una persona suspendida, y en qué plazo | Club | La pantalla dice que está sin definir si falta el dato |
| Revisión profesional del texto de privacidad | Producto | Hoy lo ha redactado el equipo |
| Iniciales y nivel en la imagen de los partidos abiertos | Producto | Las ve cualquiera que reciba el enlace |
| Objetivos numéricos de uso | Producto | Sin ellos no se puede decir si va bien |

## Propuestas

### Producto

1. Ver la disponibilidad real de las pistas, si el club ofrece una vía autorizada.
2. Horas de más demanda, en los indicadores.
3. Un botón para borrar la solicitud cuando la han rechazado. Hoy se borra sola a los 90 días.
4. Perfiles de menores, según lo que se decida.
5. Descargar los datos propios.

### Técnica

1. **Copias de seguridad diarias y fuera de la base de datos.** Ver [Copias](../08-operacion/copias-y-recuperacion.md).
2. Comprobación automática de accesibilidad en los recorridos.
3. Medir el rendimiento real en móviles.
4. Un aviso de caída que no dependa de GitHub.

## Descartado

| Idea | Motivo |
|---|---|
| Clasificación pública de socios | Compara a las personas sin ayudarles a jugar |
| Invitados que no son socios | La app es solo para socios |
| Guardar claves del Área de Socios | Es un riesgo inaceptable para los socios |
| Reto mensual y resumen semanal por aviso | No resuelven un problema que se conozca |
| Torneos en un solo día | Incumplen el turno por persona y día |
