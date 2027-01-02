# Manual de operación

## Rutina

| Cuándo | Qué |
|---|---|
| Cada día | Revisar solicitudes de alta y resultados en disputa |
| Cada semana | Mirar el registro y el gasto en Railway |
| Cada mes | `npm audit --omit=dev`, actualizaciones pendientes y que la vigilancia sigue encendida |
| En cada publicación | [Comprobación posterior](entornos-y-despliegue.md) |

Estas revisiones son manuales: alguien tiene que tenerlas a su cargo.

## Vigilancia

GitHub pregunta tres veces por hora si la app funciona. Si falla tres veces seguidas, **manda un correo** a quien creó la vigilancia o
cambió por última vez su horario, si tiene activados los avisos de Actions. Si
se apaga y otra persona la enciende, pasa a recibirlo esa persona.

| `failing` dice | Qué pasa | Qué hacer |
|---|---|---|
| `base` | La app no llega a Postgres | Mira el estado de la base en Railway |
| `tarea` | La tarea lleva más de 20 minutos sin pasar | Busca `[plazos]` y reinicia el servicio |
| `correo` | Hay correos atascados más de una hora | Mira Resend y busca `[correo]` |
| No responde | La app está caída | Mira el último despliegue en Railway |

GitHub la apaga tras 60 días sin cambios en el repositorio. Para encenderla: Actions → Vigilancia → Enable workflow.

## Dónde mirar

| Pregunta | Lugar |
|---|---|
| ¿Está publicada la última versión? | Railway → servicio de la app → Deployments |
| ¿Funciona ahora? | `https://padelnautico.es/api/salud` |
| ¿Quién hizo un cambio en Administración? | Administración → Historial, como superadministrador |
| ¿Por qué se va la gente? | Administración → Resumen |
| ¿Qué error ha dado? | Railway → registro del servicio |
| ¿Salen los correos? | Panel de Resend |
| ¿Se puede entrar? | Google Cloud → credenciales de OAuth |
| ¿Cuánto cuesta? | Railway → Usage |

### Marcas del registro

| Marca | Origen |
|---|---|
| `[plazos]` | Falló la tarea de cada 5 minutos o la puesta al día de un partido |
| `plazos:` | No se pudo borrar una cuenta caducada |
| `[competiciones]` | Falló la puesta al día de un torneo o una liga |
| `[espera]` | Falló un aviso de la lista de espera |
| `[quiero jugar]` | Falló un aviso de «Buscar compañeros» |
| `[historial]` | El cambio se hizo, pero no quedó anotado |
| `[baja]` | Falló el correo o la respuesta de una baja |
| `[copias]` | No se pudo borrar una copia caducada |
| `[sesión]` | Falló la renovación de una sesión |
| `[vista previa]` | No se pudo leer el partido de un enlace: sale la imagen general |
| `[salud]` | La app no llegó a la base al comprobar su estado |
| `[mensajes]` | El mensaje se guardó, pero falló su aviso |
| `[entrada]` | Falló una entrada con Google |
| `[acción]` | Fallo inesperado al guardar algo |
| `[avisos]`, `[correo]`, `[móvil]` | Falló un envío |
| `[base de datos]` | Se cortó una conexión con Postgres |

## Problemas frecuentes

### Nadie puede entrar

1. Abre la portada. Si dice que aún no está abierta, falta `DATABASE_URL` o una variable de Google.
2. Comprueba que en Google está autorizada `https://padelnautico.es/auth/callback`.
3. Comprueba que `NEXT_PUBLIC_APP_URL` es la dirección pública.
4. Busca `[entrada]` en el registro.

### Una persona no puede entrar

- Si abre el enlace desde Instagram, WhatsApp u otra app, que lo abra en Safari o Chrome.
- Si ve «Solicitud enviada», su alta está sin aprobar.
- Si ve un motivo, la rechazaron o está suspendida.

### No llegan correos

1. ¿Tiene avisos en el móvil? Entonces no recibe correo: es lo previsto. Los de su cuenta (alta, suspensión y cargos) sí
   llegan siempre.
2. ¿Los ha apagado en su perfil, o solo ese tema?
3. Mira en Resend si salió y si rebotó.
4. Comprueba `RESEND_API_KEY`, `RESEND_FROM` y que el dominio sigue verificado.

El aviso está siempre en la app.

### No llegan avisos al móvil

- En iPhone, la app tiene que estar en la pantalla de inicio.
- De 22:00 a 08:00 solo suenan los urgentes.
- ¿Ha apagado ese tema en su perfil?
- Que los apague y los vuelva a activar en Perfil, y use el aviso de prueba.

### Los plazos van con retraso

Lo que se ve en pantalla es correcto igualmente. Reinicia el servicio y comprueba que desaparece `[plazos]`.

### El servidor no arranca tras publicar

Lo más probable es una migración. El registro dice cuál. Vuelve a la versión anterior y corrige en una rama.

## Gravedad

| Nivel | Ejemplo | Respuesta |
|---|---|---|
| Crítica | Se ven datos ajenos o se pierden datos | Parar la app y avisar a Producto de inmediato |
| Alta | Nadie puede entrar o unirse | Volver a la versión anterior y después investigar |
| Media | Falla una función con alternativa | Arreglar en el siguiente cambio |
| Baja | Un texto o un detalle visual | A la lista |

No hay horario de soporte ni tiempos de respuesta comprometidos.

### Si hay datos personales afectados

1. Corta el acceso: para el servicio si hace falta.
2. Guarda el registro. No borres nada.
3. Avisa al responsable de los datos. La ley puede exigir comunicarlo a la autoridad **en 72 horas**: lo decide con
   asesoría legal.
4. Cambia los secretos que hayan podido quedar expuestos.
5. No lo publiques en el repositorio.

### Después de una incidencia grave

Escribe qué pasó, cuánto duró, la causa, qué lo habría evitado y qué se cambia. Sin buscar culpables ni incluir datos
personales.
