# Roles y permisos

Fuente única en el código: `src/lib/domain/roles.ts`. El servidor comprueba el permiso en cada petición.

## Estado de la cuenta

```mermaid
stateDiagram-v2
    [*] --> pendiente: pide el alta
    pendiente --> aprobado: se aprueba
    pendiente --> rechazado: se rechaza con motivo
    rechazado --> pendiente: corrige y reenvía
    aprobado --> suspendido: se suspende con motivo
    suspendido --> aprobado: se readmite
    pendiente --> borrado: borra su cuenta
    aprobado --> borrado: borra su cuenta
    rechazado --> borrado: pasan 90 días
    suspendido --> borrado: borra su cuenta
```

El alta de un superadministrador se aprueba sola.

| Estado | Qué puede hacer |
|---|---|
| Sin alta | Solo el formulario |
| Pendiente | Contestar el cuestionario y ver su estado |
| Aprobado | Todo lo de socio |
| Rechazado | Leer el motivo, corregir y reenviar |
| Suspendido | Leer el motivo, la privacidad y borrar su cuenta |
| Borrado | Nada: ya no hay datos personales ni acceso |

## Cargos

| Permiso | Gestor | Administrador | Superadministrador |
|---|:-:|:-:|:-:|
| `altas`: aprobar y rechazar solicitudes | Sí | Sí | Sí |
| `resultados`: decidir resultados en disputa | Sí | Sí | Sí |
| `socios`: resumen, indicadores, fichas, suspensiones, niveles y ausencias | — | Sí | Sí |
| `horas`: horas de los turnos | — | Sí | Sí |
| `partidos`: cancelar partidos y quitar jugadores | — | Sí | Sí |
| `torneos`: competiciones | — | Sí | Sí |
| `cargos`: nombrar gestores y administradores, y ver el historial | — | — | Sí |

- El **superadministrador** sale de la variable `ADMIN_EMAILS`. No se guarda en la base de datos ni se cambia en la app.
- Los demás cargos se guardan en `club_members.role`.
- Cada cambio hecho desde Administración queda en el **historial**: quién, qué, a quién y cuándo. Solo lo ve el
  superadministrador. Se guarda un año.
- Las **novedades** de administración se enseñan solo a quien tiene el permiso de esa parte.
- Un cambio de cargo vale desde la siguiente petición, y la persona recibe un aviso.

## Dentro de un partido

| Acción | Jugador | Organizador | Con cargo |
|---|:-:|:-:|:-:|
| Ver un partido abierto | Sí | Sí | Sí |
| Ver un partido privado | Sí | Sí | Con permiso `resultados` |
| Leer y escribir mensajes | Sí | Sí | **No**, salvo que juegue |
| Apuntar la pista o encargarse de ella | Sí | Sí | — |
| Apuntar o contestar el resultado | Sí, si le toca | Sí, si le toca | — |
| Cambiar la hora, las condiciones o abrir a todos | — | Sí | — |
| Cambiar las posiciones de los cuatro, antes del resultado | Sí | Sí | — |
| Añadirlo a su calendario | Sí | Sí | — |
| Cancelar | — | Sí | Con permiso `partidos` y motivo |
| Quitar a un jugador | — | — | Con permiso `partidos` y motivo |

Una persona invitada, en lista de espera o con el enlace también puede ver un partido privado, según su caso.
En un partido que no juega, el equipo ve nombre e inicial, como cualquier socio.
El partido de un cruce solo lo ven sus cuatro jugadores y quien revisa resultados.

## Separación de funciones

- Nadie decide un resultado, un cruce o una ausencia de un partido que jugó.
- Nadie ajusta su propio nivel.
- No se puede suspender a alguien con cargo: antes hay que quitárselo.
- Los administradores no leen los mensajes de los partidos que no juegan.
