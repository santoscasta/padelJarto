# Contenidos y tono

## Voz

Un compañero del club que sabe cómo va la cosa: claro, breve y sin alboroto.

- De **tú**, en español de España.
- Frases cortas. Una idea por frase.
- Verbos concretos en los botones: «Publicar partido», no «Aceptar».
- Sin jerga, sin emojis y sin exclamaciones de más.
- Sin nombres propios en lo que se ve con el móvil bloqueado.

## Patrones

| Caso | Así | Así no |
|---|---|---|
| Plazo | Responde hoy antes de las 20:59 | Responde pronto |
| Error | Elige una hora de la lista. | Error de validación |
| No se puede | Ya tienes un partido ese día. | Acción no permitida |
| Hecho | Pista guardada. | ¡Operación realizada con éxito! |
| Vacío | No hay partidos abiertos. Crea uno. | Sin resultados |
| Sin permiso | No encontramos este partido. | Acceso denegado |

## Formatos

| Dato | Formato | Función |
|---|---|---|
| Fecha corta | sábado 26 | `dayShort` |
| Fecha larga | sábado 26 de diciembre | `dayLong` |
| Fecha y hora | lunes 28 a las 21:10 | `momentText` |
| Hora | 19:30, en 24 h | `clockOf` |
| Nivel | 3,4 en listas; 3,42 en perfil y resultado | `formatLevel`, `formatLevelFine` |
| Tanteo | 6-4, 3-6, 4-2 | `scoreText` |
| Persona | Nombre e inicial: Marta R. | `shortName` |

## Palabras que se cuidan

- «Apuntar la pista», nunca «reservar» cuando se habla de la app.
- «Área de Socios» para la web del club.
- «Iniciativa de socios», nunca «app oficial».
- No se dice por qué **otra persona** no puede jugar.
- Una plaza guardada: «Esperando respuesta», sin decir de quién.
- «Buscar compañeros» dice cuánta gente hay, nunca quién.

## Novedades

Cada publicación que se nota lleva su entrada en `src/lib/view/news.ts`, con la fecha real:

- Lo que sirve a cualquier socio va en `items`, en una frase que diga qué puede hacer.
- Lo interno o de Administración va en `staff`, con el permiso que hace falta para leerlo.
- El título lo leen todos: no habla de lo interno.

## Correos

- El asunto es la primera frase del aviso.
- Un solo botón: «Abrir en Pádel Náutico».
- El de bienvenida tiene diseño propio (`src/lib/service/welcome-html.ts`).
- El de despedida pregunta por qué se va la persona. Su botón es «Decir por qué me voy» y dice que es el último.
