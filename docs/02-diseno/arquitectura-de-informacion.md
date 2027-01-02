# Arquitectura de información y flujos

## Mapa

```mermaid
flowchart TD
    raiz["/"] --> login["/login · Entrada"]
    raiz --> app["/app · Inicio"]
    enlace["/p/[codigo] · Enlace compartido"] --> ficha
    login --> alta["/alta · Solicitud"]
    alta --> nivel["/nivel · Cuestionario"]
    alta --> app
    app --> nuevo["/app/partidos/nuevo · Crear"]
    app --> ficha["/app/partidos/[id] · Ficha"]
    ficha --> resultado["…/resultado"]
    app --> avisame["/app/avisame · Mis alertas"]
    app --> quiero["/app/quiero · Buscar compañeros"]
    quiero --> ficha
    app --> comp["/app/competiciones"]
    comp --> compid["…/[id] · Competición"]
    compid --> cruce["…/cruces/[cruce]"]
    compid --> pareja["…/pareja/[codigo]"]
    app --> mis["/app/mis-partidos"]
    app --> avisos["/app/avisos"]
    app --> perfil["/app/perfil"]
    perfil --> editar["…/editar"]
    perfil --> comps["/app/companeros"]
    ficha --> socio["/app/socios/[id]"]
    perfil --> admin["/app/admin"]
```

`/privacidad`, `/offline` y `/baja/[id]` (el enlace del último correo) se abren sin sesión. La lista completa, con su acceso, está en
[Rutas y pantallas](../04-frontend/rutas-y-pantallas.md).

## Navegación

| | Móvil y tableta (< 1024 px) | Escritorio (≥ 1024 px) |
|---|---|---|
| Principal | Barra inferior: Inicio, Crear, Mis partidos, Perfil | Cabecera, con «Crear partido» como botón |
| Torneos y liga | Dentro de Inicio | En la cabecera |
| Novedades | Megáfono junto a la campana, con un punto si hay algo sin leer | Igual |
| Avisos | Campana con contador | Campana con contador |
| Administración | En Perfil | En la cabecera, con lo pendiente |

## Flujo 1: de la entrada al primer partido

```mermaid
flowchart LR
    a[Entrar con Google] --> b[Pedir el alta]
    b --> c[Contestar cinco preguntas]
    b --> d{El equipo revisa}
    d -- aprueba --> e[Correo de bienvenida]
    d -- rechaza --> f[Leer el motivo y corregir]
    f --> d
    e --> g[Ver partidos que encajan]
    g --> h[Unirse o crear]
```

El cuestionario se puede hacer mientras se espera la aprobación.

## Flujo 2: de crear a jugar

```mermaid
flowchart LR
    a[Crear partido] --> b[Compartir o invitar]
    b --> c{¿Cuatro?}
    c -- no --> b
    c -- sí --> d[Se abre la reserva a las 00:00]
    d --> e[El encargado reserva en el Área de Socios]
    e --> f{¿Hay pista?}
    f -- sí --> g[Apunta el número en la app]
    f -- no --> h[Cambiar la hora o cancelar]
    g --> i[Jugar]
    i --> j[Apuntar el resultado]
    j --> k[Un rival confirma]
    k --> l[Cambia el nivel]
```

Hasta que se apunta el resultado, los jugadores pueden cambiar las posiciones y las parejas.

### Empezar sin partido: «Buscar compañeros»

```mermaid
flowchart LR
    a[Marcar días libres] --> b{¿Hay tres personas más?}
    b -- no --> c[Aviso cuando las haya]
    c --> d
    b -- sí --> d[Elegir la hora]
    d --> e[Partido con tres plazas guardadas]
    e --> f{¿Aceptan?}
    f -- sí --> g[Partido completo]
    f -- no --> h[Plaza para cualquiera]
```

Se entra desde Inicio y desde un día vacío. Nunca se dice quién más lo ha marcado.

## Flujo 3: alguien se cae

```mermaid
flowchart LR
    a[Baja] --> b{¿Lista de espera?}
    b -- no --> c[Plaza para cualquiera y «Mis alertas»]
    b -- sí --> d[Turno para quien va primero]
    d -- acepta --> e[Partido completo]
    d -- no puede o vence --> f{¿Hay más gente?}
    f -- sí --> d
    f -- no --> c
```

Si el partido está a punto de empezar no hay turnos: se avisa a todos y entra quien llegue antes.

## Flujo 4: jugar un cruce

```mermaid
flowchart LR
    a[Proponer fecha] --> b{¿Pueden los otros tres?}
    b -- no --> a
    b -- sí --> c[Partido normal con pista y resultado]
    c --> d[Actualiza la tabla o el cuadro]
    a -- acaba el plazo --> e[Por decidir]
    e --> f[Decide un administrador que no juega]
```

## Estados comunes

| Estado | Qué se ve |
|---|---|
| Cargando | Siluetas con la forma del contenido |
| Vacío | Qué pasa y qué se puede hacer |
| Error al guardar | Mensaje junto al botón. Lo escrito se conserva |
| Sin permiso o no existe | El mismo texto, para no revelar cuál de los dos es |
| Sin conexión | Página propia, sin datos guardados |
