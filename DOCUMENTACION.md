# API Trivia

Base URL: `http://localhost:8080`
Formato: JSON. Errores: `{"error":"mensaje"}`

## Configuración

- Base de datos y usuario: `src/main/resources/application.properties`
- Clave de administrador: `trivia.admin.key=TuClave` o variable de entorno `TRIVIA_ADMIN_KEY`. Si está vacía, los endpoints de administrador responden 401.
- Ejecutar: `mvn spring-boot:run`

## Autenticación

- Administrador: cabecera `X-Admin-Key: <clave>` en `GET /api/preguntas`, `POST /api/preguntas` y `DELETE /api/preguntas/{id}`.
- Jugador: al crear o unirse a una partida se recibe un `token` secreto. Se envía en la cabecera `X-Jugador-Token` en iniciar, responder y siguiente. El `jugadorId` es público y no sirve para actuar en nombre de nadie.
- Sin token o con token inválido: 401. Acción de anfitrión hecha por otro jugador: 403.

## GET

`/api/categorias`
Lista de categorías: `[{"id":"Historia","nombre":"Historia"}]`

`/api/preguntas/aleatorias?cantidad=10&categoria=Historia&dificultad=easy`
Parámetros opcionales. `cantidad` de 1 a 50. `dificultad`: `easy`, `medium`, `hard`.
No incluye la respuesta correcta.
Respuesta: `[{"id":12,"category":"Historia","question":"...","options":["a","b","c","d"],"difficulty":"easy"}]`

`/api/preguntas` (administrador)
Lista todas las preguntas con su respuesta correcta. Filtros opcionales: `categoria`, `dificultad`.

`/api/partidas/{id}`
Estado de la partida: `id`, `tipo`, `modalidad`, `estado`, `anfitrionId`, `jugadores` (id, nombre, puntos, activo), `preguntaActual`, `totalPreguntas`, `turnoJugadorId`, `preguntaCerrada`, `segundosPorPregunta`, `segundosRestantes`, `opcionCorrecta` (solo cuando la pregunta está cerrada, si no es `null`) `version`, `categorias` (lista vacía significa todas) y `dificultad` (vacía significa todas).

`/api/partidas/{id}/eventos`
Flujo de eventos (Server-Sent Events). Envía el estado de la partida en tiempo real. Ver sección Tiempo real.

`/api/partidas/{id}/pregunta`
Pregunta actual sin la respuesta correcta, con `segundosRestantes` y la lista `respondieron`.

`/api/partidas/{id}/resultados`
Clasificación y ganador de una partida finalizada.

`/api/resultados`
Historial de partidas finalizadas.

## POST

`/api/preguntas/verificar`
Body: `{"preguntaId":12,"respuesta":"texto de la opción elegida"}`
Respuesta: `{"correcta":true,"respuestaCorrecta":"..."}`

`/api/partidas`
Individual: `{"nombre":"Carloz","tipo":"INDIVIDUAL","totalPreguntas":10}`
Multijugador: `{"nombre":"Carloz","tipo":"MULTIJUGADOR","modalidad":"TIEMPO_REAL","totalPreguntas":10,"segundosPorPregunta":20}`
`categorias` (opcional): lista de categorías, por ejemplo `["Historia","Ciencia"]`. Si se omite, se usan todas. Aplica a individual y multijugador.
`dificultad` (opcional): `easy`, `medium` o `hard`. Si se omite, se usan todas.
Ejemplo: `{"nombre":"Carloz","tipo":"INDIVIDUAL","totalPreguntas":10,"categorias":["Historia"],"dificultad":"easy"}`
Si hay menos preguntas que `totalPreguntas` con esos filtros, la partida usa las que haya. Si no hay ninguna, responde 409. Categoría o dificultad inexistente responde 400.
`modalidad`: `TIEMPO_REAL` o `POR_TURNOS`. `segundosPorPregunta`: de 5 a 120, por defecto 20 (solo multijugador).
Respuesta: `{"jugadorId":"...","token":"...","partida":{...}}`. El `id` de la partida es el código de la sala.

`/api/partidas/{id}/unirse`
Body: `{"nombre":"Ana"}`
Máximo 8 jugadores, solo mientras la sala espera. Respuesta igual a crear: `jugadorId`, `token` y `partida`.

`/api/partidas/{id}/iniciar`
Cabecera `X-Jugador-Token` del anfitrión. Sin body. Mínimo 2 jugadores.

`/api/partidas/{id}/responder`
Cabecera `X-Jugador-Token`. Body: `{"opcion":0}`
Respuesta: `{"correcta":true,"opcionCorrecta":0,"puntosGanados":10,"preguntaCerrada":false,"quedanPreguntas":true,"puntuaciones":[...]}`

`/api/partidas/{id}/siguiente`
Cabecera `X-Jugador-Token` (en multijugador, solo el anfitrión). Sin body. Avanza a la siguiente pregunta o finaliza y guarda los resultados.

`/api/partidas/{id}/saltar-turno`
Cabecera `X-Jugador-Token` del anfitrión. Sin body. Solo en `POR_TURNOS`: cierra la pregunta actual sin respuesta (el jugador del turno recibe 0). La partida avanza sola a los 5 segundos o con `siguiente`.

`/api/partidas/{id}/salir`
Cabecera `X-Jugador-Token`. Sin body. El jugador abandona la partida por su cuenta. Su token deja de funcionar (403).

`/api/partidas/{id}/expulsar/{jugadorId}`
Cabecera `X-Jugador-Token` del anfitrión. Sin body. Solo multijugador. Expulsa a otro jugador. El anfitrión no puede expulsarse a sí mismo (400); debe usar `salir`. Al expulsado su token deja de funcionar (403).

`/api/preguntas` (administrador)
Body: `{"texto":"...","opciones":["a","b","c","d"],"correcta":0,"categoria":"Historia","dificultad":"easy"}`
`dificultad` es opcional y por defecto es `medium`.

## PUT

No hay endpoints PUT.

## DELETE

`/api/preguntas/{id}` (administrador)
Elimina una pregunta. Responde 204 sin contenido.

## Reglas del juego

- Cada jugador puede responder una sola vez por pregunta. Un segundo intento responde 409 `Ya respondiste esta pregunta` y no suma puntos.
- Respuesta correcta suma 10 puntos. Incorrecta o sin responder suma 0.
- Responder con la pregunta cerrada responde 409.
- En `POR_TURNOS` solo responde el jugador del turno (`turnoJugadorId`). El turno rota con cada pregunta. Otro jugador recibe 409 `No es tu turno`.
- En `TIEMPO_REAL` todos responden la misma pregunta. Se cierra cuando todos respondieron o se acaba el tiempo.
- En multijugador cada pregunta tiene límite de tiempo. Al agotarse, se cierra sola y quien no respondió recibe 0 puntos.
- En multijugador, 5 segundos después de cerrarse una pregunta la partida avanza sola a la siguiente (o finaliza). El anfitrión puede adelantarlo con `siguiente`.
- En individual no hay límite de tiempo ni avance automático: se avanza con `siguiente`.
- Salir y expulsar en la sala de espera elimina al jugador de la lista. Durante la partida el jugador queda con `activo: false`, conserva sus puntos en la clasificación y deja de contar para los turnos y para el cierre de la pregunta.
- Si sale el anfitrión, el rol pasa al primer jugador activo. Si en una partida en curso quedan menos de 2 jugadores activos, la partida finaliza y guarda resultados.
- Si sale el jugador al que le tocaba responder en `POR_TURNOS`, la pregunta se cierra de inmediato. En `TIEMPO_REAL`, si los que quedan ya respondieron, la pregunta se cierra.
- Si sale una persona en una partida individual, la partida se elimina y no se guardan resultados.

## Tiempo real

El servidor avisa los cambios por SSE. Ejemplo en JavaScript:

```js
const origen = new EventSource(`${BASE}/api/partidas/${id}/eventos`);
origen.addEventListener('estado', (e) => {
  const partida = JSON.parse(e.data);
});
```

Se envía un evento `estado` al unirse un jugador, iniciar, responder alguien, cerrarse la pregunta (por respuestas o por tiempo), avanzar la pregunta y finalizar.

Cuando llega un evento, la página debe actualizar la pantalla y, si cambió `preguntaActual`, pedir `GET /api/partidas/{id}/pregunta`. El contador visible se calcula en el navegador a partir de `segundosRestantes`.

Alternativa sin SSE: consultar `GET /api/partidas/{id}` cada segundo y comparar `version`. Si cambió, hay novedades.

## Seguridad de preguntas

- `/api/preguntas/aleatorias` y `/api/partidas/{id}/pregunta` nunca incluyen la respuesta correcta.
- La respuesta correcta se conoce después de responder (`responder` o `verificar`) y, en partidas, cuando la pregunta se cierra (`opcionCorrecta`).
