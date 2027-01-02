# Modelo de datos

Todo vive en Postgres, en tablas `club_*`. Solo se conecta el servidor. El esquema se construye con los archivos de
`db/migrations`, en orden.

## Diagrama

```mermaid
erDiagram
    club_accounts ||--o{ club_sessions : abre
    club_accounts ||--o| club_members : "mismo id"
    club_members ||--o{ club_match_players : juega
    club_matches ||--o{ club_match_players : "tiene hasta 4"
    club_matches ||--o{ club_level_changes : mueve
    club_members ||--o{ club_level_changes : recibe
    club_members ||--o{ club_level_adjustments : "se le ajusta"
    club_matches ||--o{ club_messages : contiene
    club_members ||--o{ club_messages : escribe
    club_members ||--o{ club_notices : recibe
    club_members ||--o{ club_devices : activa
    club_sessions |o--o{ club_devices : "mientras dure"
    club_members ||--o| club_photos : sube
    club_members ||--o| club_availability : marca
    club_members ||--o{ club_wishes : "quiere jugar"
    club_members ||--o{ club_admin_log : "hace o recibe"
    club_members ||--o{ club_companions : guarda
    club_members ||--o{ club_mutes : silencia
    club_matches ||--o{ club_absences : registra
    club_members ||--o{ club_absences : "se le marca"
    club_matches |o--o| club_matches : "repite a"

    club_members {
        uuid id PK
        text status
        text role
        text member_number
        text gender
        numeric elo
        int rated
        timestamptz privacy_at
        text_array quiet
    }
    club_matches {
        uuid id PK
        text code UK
        date day
        text time
        text visibility
        text kind
        text court_state
        text status
        jsonb extra
        timestamptz next_at
        int version
    }
    club_match_players {
        uuid match_id PK
        uuid member_id PK
        int seat
        date day
        boolean active
    }
    club_competitions {
        uuid id PK
        text status
        jsonb state
        timestamptz next_at
        int version
    }
```

`club_competitions` guarda la competición entera en `state`. Sus cruces se enlazan con los partidos desde
`club_matches.extra → fixture`, no con una clave foránea.

`club_farewells` y `club_leave_reasons` no están en el diagrama a propósito: nada las une con una persona.

## Tablas

| Tabla | Contenido |
|---|---|
| `club_accounts` | Cuenta de Google con la que entra cada persona |
| `club_sessions` | Huella del identificador de sesión y su caducidad |
| `club_members` | Ficha, estado del alta, cargo y nivel |
| `club_matches` | Partido, pista, resultado y próximo plazo |
| `club_match_players` | Quién ocupa cada plaza |
| `club_level_changes` | Cambio de nivel por partido |
| `club_level_adjustments` | Ajustes hechos por un administrador, con motivo |
| `club_notices` | Avisos y su cola de correo y móvil |
| `club_devices` | Dispositivos con avisos activados |
| `club_photos` | Foto reducida, de 1 MB como mucho |
| `club_availability` | Franjas de «Mis alertas» |
| `club_wishes` | Días sueltos de «Buscar compañeros» y si ya se avisó |
| `club_companions`, `club_mutes` | Listas privadas de cada persona |
| `club_absences` | Quién no se presentó, según quién |
| `club_messages` | Mensajes de cada partido |
| `club_competitions` | Torneos y liga |
| `club_admin_log` | Historial de lo que hace el equipo |
| `club_farewells` | Preguntas de baja sin contestar. El correo, solo hasta que sale o un día |
| `club_leave_reasons` | Motivo, comentario y día. Sin persona |
| `club_settings` | Ajustes: horas de los turnos, claves de los avisos y última pasada de la tarea |
| `club_migrations` | Migraciones ya aplicadas |

En `club_members`, `privacy_at` es cuándo se aceptó la privacidad y se declaró la mayoría de edad; en las cuentas antiguas
no se sabe. `quiet` son los temas de avisos apagados.

## Qué hay en `extra`

Datos del partido que solo se leen junto con él: lista de espera, turnos perdidos, invitaciones, personas quitadas,
personas ya avisadas, momento de avisar a las alertas, cruce, si es amistoso, quién lo propuso desde «Buscar compañeros», cuántas plazas cubrió la lista de espera y las parejas
anteriores a cada cambio de posiciones. El tipo es `MatchExtra`, en
`src/lib/domain/match.ts`. Su campo `repeatOf` no va aquí: tiene columna propia.

## Reglas que impone la base

| Índice único | Impide |
|---|---|
| `club_one_per_day` | Dos partidos no cancelados de una persona el mismo día |
| `club_court_once` | Dos partidos en la misma pista, día y hora |
| `club_repeat_once` | Tener dos repeticiones vivas del mismo partido |
| `(match_id, seat)` | Dos personas en la misma plaza |

Además hay comprobaciones de estados, rangos y tamaños en casi todas las columnas.

## Funciones

| Función | Qué hace |
|---|---|
| `club_commit` | Guarda un partido con sus plazas, niveles y avisos, o nada |
| `club_save_competition` | Lo mismo con una competición |
| `club_notify` | Crea avisos y decide su canal |
| `club_claim_mail`, `club_claim_push` | Reservan envíos sin que dos procesos cojan el mismo |
| `club_forget` | Borra los datos de una persona y anonimiza lo jugado |
| `club_forget_copies` | Lo mismo en las copias internas |
| `club_purge` | Borra lo caducado |
| `club_fixture_drift` | Encuentra partidos que no cuadran con su cruce |

`club_commit` responde `ok`, `conflicto`, `dia_ocupado`, `pista_ocupada` o `ya_repetido`.

## Migraciones

| Archivo | Cambio |
|---|---|
| `001_pala.sql` | Esquema base |
| `002_turno_21.sql` | Turno de las 21:00 |
| `003_avisos_movil.sql` | Dispositivos y cola del móvil |
| `004_plazas_y_companeros.sql` | Espera, invitaciones, compañeros y ausencias |
| `005_competiciones.sql` | Torneos y liga |
| `006_mixtos_y_ajuste_de_nivel.sql` | Mixtos y ajustes de nivel |
| `007_cargos.sql` | Gestor y administrador |
| `008_bienvenida_a_todos.sql` | Correo de bienvenida, una sola vez |
| `009_motivo_del_ajuste.sql` | Motivo del ajuste |
| `010_mensajes.sql` | Mensajes del partido |
| `011_colas_copias_e_historial.sql` | Reintentos, borrado en las copias e historial del equipo |
| `012_motivo_de_baja.sql` | Por qué se va la gente |
| `013_avisos_y_quiero_jugar.sql` | Temas de avisos y «Quiero jugar» |

Cómo escribir una nueva: [Base de datos](../05-backend/base-de-datos.md).
