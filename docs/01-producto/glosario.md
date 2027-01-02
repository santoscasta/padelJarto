# Glosario

Las mismas palabras en la pantalla, en el código y en los documentos.

| Término | Significado | En el código |
|---|---|---|
| Alta | Solicitud para usar la app, que revisa el equipo | `MemberStatus` |
| Amistoso | Partido que no mueve el nivel | `friendly` |
| Área de Socios | Web del club donde se reservan las pistas. Es ajena a esta app | `src/lib/club.ts` |
| Ausencia | Marca de que alguien no se presentó | `Absence` |
| Buscar compañeros | Antes, «Quiero jugar». Días sueltos en los que alguien quiere jugar | `Wish` |
| Cargo | Gestor, administrador o superadministrador | `Role` |
| Compañero | Persona guardada para invitarla. Es una lista privada | `companions` |
| Competición | Liga o torneo por parejas | `Competition` |
| Condiciones | Nivel, quién juega y si es amistoso | `Conditions` |
| Cruce | Enfrentamiento entre dos parejas de una competición | `Fixture` |
| Encargado | Quien se compromete a reservar la pista | `bookerId` |
| Enlace | Dirección `/p/[codigo]` para compartir un partido. El de quien juega lleva el pase; el de los demás, no | `code`, `sharedMatch` |
| Franja | Mañana, tarde o noche de un día de la semana | `SlotKey` |
| Historial | Registro de lo que hace el equipo en Administración | `club_admin_log` |
| Lista de espera | Quienes quieren entrar en un partido completo | `waiting` |
| Mis alertas | Antes, «Avísame». Franjas en las que alguien quiere que le propongan partidos | `Availability` |
| Mixto | Partido con parejas de una mujer y un hombre | `kind: 'mixto'` |
| Muestra | Versión con datos inventados | `PALA_DEMO` |
| Nivel | De 1,0 a 7,0. Se guarda como ELO | `elo` |
| Novedades | Ventana con lo que ha cambiado en la app | `NEWS` |
| Organizador | Quien crea el partido o hereda ese papel | `organizerId` |
| Pala | Nombre anterior de la app. Queda en nombres internos y diseños antiguos | `pala_sesion`, `001_pala.sql` |
| Pase | Lo que permite entrar sin cumplir las condiciones del partido | `pass` |
| Plazo | Momento en que algo cambia solo | `nextAt`, `advance` |
| Posiciones | Quién ocupa cada plaza y, por tanto, las parejas | `arrangeSeats` |
| Provisional | Nivel con menos de 10 partidos que cuentan | `isProvisional` |
| Repetición | Partido nuevo a partir de uno jugado | `repeatOf` |
| Tema | Grupo de avisos que se puede apagar fuera de la campana | `Topic`, `quiet` |
| Titular | Persona a cuyo nombre está la reserva | `court.holderId` |
| Turno (de espera) | Tiempo en que una plaza se guarda para una persona | `until` |
| Turno (de pista) | Hora de inicio de las que admite el club | `getHours` |
