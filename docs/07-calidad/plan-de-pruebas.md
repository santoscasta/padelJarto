# Plan de pruebas manual

Se pasa en la **versión de muestra** o en local, nunca con socios reales. Los datos de la muestra se rehacen cada día.

```bash
npm run build && npm run demo
```

Siete recorridos ya se prueban solos en cada cambio: ver [Estrategia de pruebas](estrategia-de-pruebas.md). Esta lista cubre
además lo que solo se ve mirando.

## Críticas: antes de publicar un cambio que las toque

| ID | Recorrido | Resultado esperado |
|---|---|---|
| PM-01 | Entrar con una persona nueva y pedir el alta | Ve «Solicitud enviada» y no ve partidos |
| PM-02 | Aprobar esa solicitud como gestor | La persona entra |
| PM-03 | Rechazarla con motivo | Lee el motivo y puede corregir |
| PM-04 | Contestar el cuestionario | Nivel entre 1,0 y 5,5, con «≈» |
| PM-05 | Crear un partido abierto | Sale en la lista y ocupa la plaza 1 |
| PM-06 | Unirse a un partido | Pide confirmación y ocupa la plaza |
| PM-07 | Unirse a otro el mismo día | No deja y dice por qué |
| PM-08 | Darse de baja de uno completo | La plaza va a la lista de espera o queda libre |
| PM-09 | Aceptar una plaza de la lista de espera | Entra. Si vence con la pantalla abierta, lo dice |
| PM-10 | Apuntar una pista ya apuntada a esa hora | No deja |
| PM-11 | Apuntar un resultado y confirmarlo como rival | Se cierra y cambia el nivel |
| PM-12 | Rechazar la contrapropuesta | Pasa a revisión de un administrador. Si es amistoso, queda sin resultado |
| PM-13 | Abrir un partido privado como socio sin cargo que no juega | Con enlace se ve; sin él, no |
| PM-14 | Leer los mensajes sin jugar ese partido | No se puede, tampoco como administrador |
| PM-15 | Abrir una sección sin permiso | Un socio ve que la página no existe; alguien del equipo, su primera sección permitida |
| PM-16 | Borrar la cuenta | Pierde el acceso y sale como «Socio dado de baja» |
| PM-17 | Unirse en pareja y que la otra persona diga que no | La plaza queda libre para cualquiera |
| PM-18 | Cambiar las parejas y que confirme quien antes era compañero | No puede: le toca al otro rival |

## Completas: antes de una entrega grande

| ID | Recorrido | Resultado esperado |
|---|---|---|
| PM-20 | Partido mixto con plazas de cada tipo | Solo se ofrecen las que corresponden |
| PM-21 | Amistoso con resultado | No cambia el nivel |
| PM-22 | Repetir un partido | Obliga a elegir día e invita solo a quien se marca |
| PM-23 | Marcar una ausencia | Solo la ven los administradores |
| PM-24 | Inscribir una pareja y publicar una liga | Grupos y cruces completos |
| PM-25 | Proponer y aceptar la fecha de un cruce | Al proponerla se crea el partido; cuando aceptan los otros tres, queda completo |
| PM-26 | Decidir un cruce sin jugar | Cambia la tabla y no el nivel |
| PM-27 | Ajustar un nivel con motivo | La persona recibe el aviso |
| PM-28 | Activar los avisos en un móvil real | Llega el de prueba |
| PM-29 | Instalar la app y quitar la conexión | Enseña la página sin conexión |
| PM-30 | Marcar un día en «Buscar compañeros» con gente disponible | Dice cuánta hay, sin nombres, y deja elegir la hora |
| PM-31 | Proponer un partido y cancelarlo | No deja proponer otro para ese día |
| PM-32 | Cambiar las condiciones a mixto con parejas que no cuadran | No deja y dice por qué |
| PM-33 | Añadir un partido al calendario en un móvil real | Se abre con la hora de Madrid |
| PM-34 | Apagar un tema de avisos | Sale en la campana y no en el móvil ni en el correo |
| PM-35 | Abrir el historial como superadministrador y como administrador | El primero lo ve; el segundo no tiene esa sección |
| PM-36 | Contestar el correo de baja dos veces | La segunda dice que el enlace ya no vale |
| PM-37 | Pegar en WhatsApp el enlace de un partido | Sale la pista con iniciales y nivel, sin nombres |

PM-36 y PM-28 necesitan un entorno con base de datos: la muestra no envía avisos ni correos.

## En cada pantalla que cambie

- [ ] 320, 390, 768, 1024 y 1440 px, sin desplazar de lado.
- [ ] Teclado, foco visible y foco tras guardar.
- [ ] Texto al 200 %.
- [ ] Nombres largos, lista vacía y error al guardar.
- [ ] El último botón no queda tapado por la barra inferior.
- [ ] Safari en iPhone y Chrome.
