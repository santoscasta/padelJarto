# Visión y alcance

## Resumen

**Pádel Náutico** es una web instalable en el móvil para que los socios de un club náutico organicen partidos de pádel
con gente de su nivel. Cubre el recorrido entero: encontrar o crear un partido, completar los cuatro, acordar quién
reserva la pista, jugar, apuntar el resultado y ver cómo se mueve el nivel.

Es una **iniciativa de socios**. No es una app oficial del club y **no reserva pistas**: la reserva se hace en el Área de
Socios del club.

## El problema

| Situación | Consecuencia |
|---|---|
| Los partidos se cierran por grupos de mensajería | Quien no está en el grupo no se entera |
| No se sabe el nivel de los demás | Partidos descompensados |
| Una baja de última hora obliga a escribir a todo el mundo | Se pierde el partido o la pista |
| La reserva se abre a las 00:00 del día anterior | Nadie sabe con claridad a quién le toca |
| Para coordinarse hay que dar el teléfono | Se comparten datos personales sin necesidad |

## Objetivos

1. **Jugar esta semana.** Cada pantalla acerca a cerrar un partido de cuatro.
2. **Nivel justo.** Se entiende, cambia con resultados confirmados y nadie edita el suyo.
3. **Solo socios.** Sin un alta aprobada no se entra ni se ven nombres. Quien recibe el enlace de un partido ve solo la vista
   previa: día, hora, condiciones, plazas, y las iniciales y el nivel de quienes juegan.
4. **Nada falla en silencio.** Si algo no se puede hacer, se dice el motivo.
5. **Para todas las edades adultas.** Texto legible, botones grandes, teclado y lector de pantalla.

## Alcance

| Dentro | Fuera, a propósito |
|---|---|
| Alta con revisión manual y cuestionario de nivel | Consultar el censo del club |
| Partidos abiertos, privados, amistosos y mixtos | Reservar o pagar la pista |
| Lista de espera, invitaciones y repetir partido | Buscador de socios |
| «Mis alertas» y «Buscar compañeros»: cuánta gente hay, sin nombres | Invitados que no son socios |
| Resultado con confirmación y revisión | Clasificación general de socios |
| Torneos y liga por parejas | Torneos de un día: el club permite un turno por persona y día |
| Mensajes entre los jugadores de un partido | Mensajes privados entre socios |
| Avisos en la app, en el móvil y por correo | Publicidad y analítica de terceros |
| Administración con tres cargos, resumen e historial | Menores de 18 años (ver [decisiones abiertas](hoja-de-ruta.md)) |

## Público y perfiles

| Perfil | Qué necesita |
|---|---|
| Socio que busca partido | Ver en segundos qué hay hoy y si encaja |
| Organizador | Crear, completar los cuatro y resolver la pista |
| Jugador | Saber qué le toca hacer y hasta cuándo |
| Pareja de competición | Poner fecha a su cruce y ver cómo va |
| Gestor | Revisar altas y resultados en disputa |
| Administrador | Además, socios, horas, partidos y torneos |
| Superadministrador | Además, dar y quitar cargos |

Los permisos exactos están en [Roles y permisos](roles-y-permisos.md).

## Condicionantes del club

Proceden de [Datos del club](../club/datos-del-club.md), con su fuente y su fecha:

- 4 pistas y turnos de 1 h 30.
- Un turno por persona y día.
- La reserva se abre a las 00:00 del día anterior, en el Área de Socios.
- No se conoce una integración pública con el sistema de reservas.

## Cómo medir si funciona

La app ya calcula estos números en **Administración → Resumen**, en agregado y sin nombres:

| Indicador | Qué dice |
|---|---|
| Socios activos | Si la comunidad crece |
| Partidos en 30 y 90 días | Si se usa y si sube o baja |
| Sin llegar a cuatro (%) | Cuántos partidos se pierden por falta de gente |
| Pista reservada (%) | Si los partidos creados llegan a tener pista |
| Con nivel medido (%) | Si el nivel se apoya en resultados y no solo en el cuestionario |
| Por qué se van | Motivos de quienes borran su cuenta, sin nombres |

Solo cuentan los partidos jugados. «Sin llegar a cuatro» son los cancelados con menos de cuatro jugadores, sin contar cruces,
sobre ellos más todos los jugados.

No hay objetivos numéricos fijados. Proponerlos es una decisión de producto pendiente.

Cuántos socios repiten **no se mide todavía**.
