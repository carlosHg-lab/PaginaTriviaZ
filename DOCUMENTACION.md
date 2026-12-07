# Documentación de la API Trivia

Referencia completa de la API REST de trivia. Para una introducción rápida y la
puesta en marcha, consulta el [README](README.md).

- **Versión:** 1.0.0
- **Base URL local:** `http://localhost:8080`
- **Formato:** JSON (`Content-Type: application/json`)
- **Prefijo de endpoints:** `/api`

## Índice

1. [Convenciones](#1-convenciones)
2. [Requisitos](#2-requisitos)
3. [Configuración](#3-configuración)
4. [Ejecución](#4-ejecución)
5. [Autenticación](#5-autenticación)
6. [Códigos de estado y errores](#6-códigos-de-estado-y-errores)
7. [Enums y valores permitidos](#7-enums-y-valores-permitidos)
8. [Referencia de endpoints](#8-referencia-de-endpoints)
9. [Modelos de datos](#9-modelos-de-datos)
10. [Reglas del juego](#10-reglas-del-juego)
11. [Flujos de ejemplo](#11-flujos-de-ejemplo)
12. [Datos iniciales](#12-datos-iniciales)
13. [Solución de problemas](#13-solución-de-problemas)
14. [Estructura del proyecto](#14-estructura-del-proyecto)
15. [Seguridad](#15-seguridad)

---

## 1. Convenciones

- Las peticiones y respuestas usan JSON, salvo el flujo SSE que usa
  `text/event-stream`.
- Los errores tienen el formato `{"error":"mensaje"}`.
- El identificador de partida (`id`) es un código de **6 caracteres en mayúsculas**
  (por ejemplo `A1B2C3`) y no distingue mayúsculas de minúsculas.
- El `jugadorId` es un UUID público. El `token` es un secreto que solo se entrega
  al crear la partida o al unirse.
- Las listas `categorias` vacías significan "todas las categorías". Una
  `dificultad` vacía significa "todas las dificultades".
- CORS está abierto a cualquier origen en la configuración actual.

## 2. Requisitos

- JDK 17
- Maven 3.9 o superior
- MySQL 8 en ejecución

## 3. Configuración

La configuración se encuentra en `src/main/resources/application.properties`.
Ese archivo **no se versiona**; usa
[`application.properties.example`](src/main/resources/application.properties.example)
como plantilla.

```bash
cp src/main/resources/application.properties.example src/main/resources/application.properties
```

| Variable | Propiedad | Descripción | Valor por defecto |
|----------|-----------|-------------|-------------------|
| `PORT` | `server.port` | Puerto HTTP | `8080` |
| `DB_URL` | `spring.datasource.url` | URL JDBC de MySQL | `jdbc:mysql://localhost:3306/trivia_db?createDatabaseIfNotExist=true&useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC&characterEncoding=UTF-8` |
| `DB_USERNAME` | `spring.datasource.username` | Usuario de MySQL | `root` |
| `DB_PASSWORD` | `spring.datasource.password` | Contraseña de MySQL | vacío |
| `TRIVIA_ADMIN_KEY` | `trivia.admin.key` | Clave de administrador | vacío |

Notas:

- `createDatabaseIfNotExist=true` crea la base de datos si no existe.
- `spring.jpa.hibernate.ddl-auto=update` crea/actualiza las tablas.
- Si `TRIVIA_ADMIN_KEY` está vacía, todos los endpoints de administrador
  responden `401`.

Ejemplo con variables de entorno:

```bash
export DB_URL="jdbc:mysql://localhost:3306/trivia_db?createDatabaseIfNotExist=true&useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC&characterEncoding=UTF-8"
export DB_USERNAME=tu_usuario
export DB_PASSWORD=tu_password
export TRIVIA_ADMIN_KEY=tu_clave_admin
export PORT=8080
```

## 4. Ejecución

Con Maven:

```bash
mvn spring-boot:run
```

Compilando y ejecutando el JAR:

```bash
mvn clean package
java -jar target/trivia-api-1.0.0.jar
```

Comprobar que el servidor responde:

```bash
curl http://localhost:8080/api/categorias
```

## 5. Autenticación

### 5.1 Administrador

Cabecera `X-Admin-Key: <TRIVIA_ADMIN_KEY>` en:

- `GET /api/preguntas`
- `POST /api/preguntas`
- `DELETE /api/preguntas/{id}`

Sin clave o con clave incorrecta: `401`.

### 5.2 Jugador

Al crear una partida o unirse a una sala se devuelve un objeto
`SesionJugador` con `jugadorId`, `token` y `partida`. El `token` debe enviarse
en la cabecera `X-Jugador-Token` en:

- `POST /api/partidas/{id}/iniciar`
- `POST /api/partidas/{id}/responder`
- `POST /api/partidas/{id}/siguiente`
- `POST /api/partidas/{id}/saltar-turno`
- `POST /api/partidas/{id}/salir`
- `POST /api/partidas/{id}/expulsar/{jugadorId}`

El `jugadorId` es público y **no** sirve para actuar en nombre de otro jugador.

- Sin token o token inválido: `401`.
- Token válido pero jugador inactivo (salió o fue expulsado): `403`.
- Acción reservada al anfitrión hecha por otro jugador: `403`.

## 6. Códigos de estado y errores

| Código | Significado |
|--------|-------------|
| `200 OK` | Petición correcta |
| `201 Created` | Recurso creado (partida o pregunta) |
| `204 No Content` | Recurso eliminado sin cuerpo |
| `400 Bad Request` | Datos inválidos, opción fuera de rango o cuerpo mal formado |
| `401 Unauthorized` | Falta autenticación o token/clave inválidos |
| `403 Forbidden` | Autenticado pero sin permisos o jugador inactivo |
| `404 Not Found` | Partida, pregunta, jugador o resultados inexistentes |
| `409 Conflict` | Conflicto con el estado actual o recurso duplicado |

Formato de error:

```json
{ "error": "Mensaje descriptivo" }
```

Un JSON mal formado o un valor de enum inválido responde `400` con
`{"error":"Cuerpo de la petición inválido"}`.

## 7. Enums y valores permitidos

### `TipoPartida`

| Valor | Descripción |
|-------|-------------|
| `INDIVIDUAL` | Un jugador. Inicia automáticamente. |
| `MULTIJUGADOR` | Sala de espera para 2 a 8 jugadores. |

### `Modalidad` (solo multijugador)

| Valor | Descripción |
|-------|-------------|
| `TIEMPO_REAL` | Todos responden la misma pregunta contra el reloj. Valor por defecto. |
| `POR_TURNOS` | Solo responde el jugador del turno actual. |

### `EstadoPartida`

| Valor | Descripción |
|-------|-------------|
| `ESPERANDO` | Sala creada, aceptando jugadores. |
| `EN_CURSO` | Partida activa. |
| `FINALIZADA` | Partida terminada con resultados guardados. |

### Dificultad

`easy`, `medium`, `hard`. En la creación de preguntas es opcional y por defecto
`medium`.

## 8. Referencia de endpoints

### 8.1 Categorías

#### `GET /api/categorias`

Devuelve las categorías existentes en el banco de preguntas.

- **Auth:** pública
- **Parámetros:** ninguno

Respuesta `200`:

```json
[
  { "id": "Historia", "nombre": "Historia" },
  { "id": "Ciencia", "nombre": "Ciencia" }
]
```

---

### 8.2 Preguntas

#### `GET /api/preguntas`

Lista todas las preguntas **incluyendo la respuesta correcta**. Requiere
administrador.

- **Auth:** `X-Admin-Key`
- **Parámetros de consulta:**

| Parámetro | Tipo | Obligatorio | Descripción |
|-----------|------|-------------|-------------|
| `categoria` | string | No | Filtra por categoría (sin distinguir mayúsculas) |
| `dificultad` | string | No | `easy`, `medium` o `hard` |

Respuesta `200`:

```json
[
  {
    "id": 12,
    "texto": "¿Cuál es la capital de Francia?",
    "opciones": ["París", "Lyon", "Marsella", "Niza"],
    "correcta": 0,
    "categoria": "Geografía",
    "dificultad": "easy"
  }
]
```

Errores: `401` (clave inválida o ausente).

#### `GET /api/preguntas/aleatorias`

Devuelve preguntas aleatorias **sin la respuesta correcta**. Las opciones se
devuelven en orden aleatorio.

- **Auth:** pública
- **Parámetros de consulta:**

| Parámetro | Tipo | Obligatorio | Por defecto | Descripción |
|-----------|------|-------------|-------------|-------------|
| `cantidad` | int | No | `10` | Entre `1` y `50` |
| `categoria` | string | No | todas | Categoría exacta |
| `dificultad` | string | No | todas | `easy`, `medium` o `hard` |

Ejemplo:

```bash
curl "http://localhost:8080/api/preguntas/aleatorias?cantidad=3&categoria=Ciencia&dificultad=easy"
```

Respuesta `200`:

```json
[
  {
    "id": 45,
    "category": "Ciencia",
    "question": "¿Cuál es el símbolo químico del oro?",
    "options": ["Au", "Ag", "Go", "Or"],
    "difficulty": "easy"
  }
]
```

Errores:

| Código | Cuándo |
|--------|--------|
| `400` | `cantidad` fuera de `1..50` o dificultad inválida |
| `404` | No hay preguntas que coincidan con los filtros |

#### `POST /api/preguntas/verificar`

Comprueba si una respuesta es correcta para una pregunta concreta.

- **Auth:** pública
- **Body:**

| Campo | Tipo | Obligatorio |
|-------|------|-------------|
| `preguntaId` | long | Sí |
| `respuesta` | string | Sí (texto exacto de la opción) |

Ejemplo:

```json
{ "preguntaId": 12, "respuesta": "París" }
```

Respuesta `200`:

```json
{ "correcta": true, "respuestaCorrecta": "París" }
```

Errores:

| Código | Cuándo |
|--------|--------|
| `400` | Faltan `preguntaId` o `respuesta` |
| `404` | La pregunta no existe |

#### `POST /api/preguntas`

Crea una pregunta. Requiere administrador.

- **Auth:** `X-Admin-Key`
- **Body:**

| Campo | Tipo | Obligatorio | Descripción |
|-------|------|-------------|-------------|
| `texto` | string | Sí | No puede estar vacío ni duplicado |
| `opciones` | string[] | Sí | Exactamente 4 opciones no vacías |
| `correcta` | int | Sí | Índice `0..3` de la opción correcta |
| `categoria` | string | Sí | Categoría de la pregunta |
| `dificultad` | string | No | `easy`, `medium`, `hard` (por defecto `medium`) |

Ejemplo:

```json
{
  "texto": "¿Cuál es la capital de Francia?",
  "opciones": ["París", "Lyon", "Marsella", "Niza"],
  "correcta": 0,
  "categoria": "Geografía",
  "dificultad": "easy"
}
```

Respuesta `201`:

```json
{
  "id": 137,
  "texto": "¿Cuál es la capital de Francia?",
  "opciones": ["París", "Lyon", "Marsella", "Niza"],
  "correcta": 0,
  "categoria": "Geografía",
  "dificultad": "easy"
}
```

Errores:

| Código | Cuándo |
|--------|--------|
| `400` | Datos inválidos, opciones distintas de 4 o dificultad inválida |
| `401` | Clave de administrador ausente o inválida |
| `409` | Ya existe una pregunta con el mismo texto |

#### `DELETE /api/preguntas/{id}`

Elimina una pregunta. Requiere administrador.

- **Auth:** `X-Admin-Key`
- **Respuesta:** `204 No Content`

Errores: `401` (clave inválida), `404` (pregunta inexistente).

---

### 8.3 Partidas

#### `POST /api/partidas`

Crea una partida individual o una sala multijugador.

- **Auth:** pública
- **Body (`CrearPartidaRequest`):**

| Campo | Tipo | Obligatorio | Por defecto | Descripción |
|-------|------|-------------|-------------|-------------|
| `nombre` | string | Sí | — | Nombre del anfitrión |
| `tipo` | enum | Sí | — | `INDIVIDUAL` o `MULTIJUGADOR` |
| `modalidad` | enum | No | `TIEMPO_REAL` (multijugador) | `TIEMPO_REAL` o `POR_TURNOS` |
| `totalPreguntas` | int | No | `10` | Mínimo `1`; se limita a las preguntas disponibles |
| `segundosPorPregunta` | int | No | `20` | Solo multijugador; entre `5` y `120` |
| `categorias` | string[] | No | todas | Lista de categorías válidas |
| `dificultad` | string | No | todas | `easy`, `medium` o `hard` |

Ejemplos:

```json
{
  "nombre": "Carloz",
  "tipo": "INDIVIDUAL",
  "totalPreguntas": 10,
  "categorias": ["Historia"],
  "dificultad": "easy"
}
```

```json
{
  "nombre": "Carloz",
  "tipo": "MULTIJUGADOR",
  "modalidad": "TIEMPO_REAL",
  "totalPreguntas": 10,
  "segundosPorPregunta": 20,
  "categorias": ["Historia", "Ciencia"]
}
```

Respuesta `201` (`SesionJugador`):

```json
{
  "jugadorId": "3f1c...",
  "token": "token-secreto",
  "partida": {
    "id": "A1B2C3",
    "tipo": "MULTIJUGADOR",
    "modalidad": "TIEMPO_REAL",
    "estado": "ESPERANDO",
    "anfitrionId": "3f1c...",
    "jugadores": [
      { "id": "3f1c...", "nombre": "Carloz", "puntos": 0, "activo": true }
    ],
    "preguntaActual": 0,
    "totalPreguntas": 10,
    "turnoJugadorId": null,
    "preguntaCerrada": false,
    "segundosPorPregunta": 20,
    "segundosRestantes": 0,
    "opcionCorrecta": null,
    "version": 0,
    "categorias": ["Historia", "Ciencia"],
    "dificultad": ""
  }
}
```

Notas:

- Las partidas `INDIVIDUAL` comienzan en estado `EN_CURSO` automáticamente.
- Si hay menos preguntas que `totalPreguntas` con esos filtros, se usan las
  disponibles. Si no hay ninguna, se responde `409`.
- El `id` de la partida es el código de la sala.

Errores:

| Código | Cuándo |
|--------|--------|
| `400` | Nombre o tipo ausentes, `totalPreguntas < 1`, segundos fuera de rango, categoría o dificultad inválida |
| `409` | No hay preguntas para los filtros indicados |

#### `POST /api/partidas/{id}/unirse`

Une un jugador a una sala multijugador en espera.

- **Auth:** pública
- **Body:** `{ "nombre": "Ana" }`

Respuesta `200`: mismo formato `SesionJugador` que al crear una partida.

Límites y reglas:

- Máximo **8 jugadores**.
- Solo mientras `estado` sea `ESPERANDO`.
- No se permiten nombres repetidos (sin distinguir mayúsculas).

Errores:

| Código | Cuándo |
|--------|--------|
| `400` | Nombre ausente |
| `404` | Partida inexistente |
| `409` | Partida individual, ya iniciada, sala llena o nombre repetido |

#### `POST /api/partidas/{id}/iniciar`

Inicia una partida multijugador. Requiere ser el anfitrión.

- **Auth:** `X-Jugador-Token` del anfitrión
- **Body:** ninguno
- **Respuesta `200`:** `PartidaVista`

Errores:

| Código | Cuándo |
|--------|--------|
| `401` | Token ausente o inválido |
| `403` | No es el anfitrión |
| `404` | Partida inexistente |
| `409` | Partida individual, ya iniciada o menos de 2 jugadores |

#### `GET /api/partidas/{id}`

Devuelve el estado actual de la partida. La URL es pública, pero incluye
`opcionCorrecta` solo cuando la pregunta está cerrada.

- **Auth:** pública
- **Respuesta `200`:** `PartidaVista`

Errores: `404` (partida inexistente).

#### `GET /api/partidas/{id}/pregunta`

Devuelve la pregunta actual **sin la respuesta correcta**.

- **Auth:** pública

Respuesta `200` (`PreguntaVista`):

```json
{
  "numero": 1,
  "total": 10,
  "texto": "¿Cuál es la capital de Francia?",
  "opciones": ["París", "Lyon", "Marsella", "Niza"],
  "categoria": "Geografía",
  "turnoJugadorId": null,
  "respondieron": ["3f1c..."],
  "segundosRestantes": 14
}
```

Errores:

| Código | Cuándo |
|--------|--------|
| `404` | Partida inexistente |
| `409` | La partida no está `EN_CURSO` |

#### `POST /api/partidas/{id}/responder`

Responde la pregunta actual.

- **Auth:** `X-Jugador-Token`
- **Body:** `{ "opcion": 0 }` (índice de la opción elegida)

Respuesta `200` (`RespuestaResultado`):

```json
{
  "correcta": true,
  "opcionCorrecta": 0,
  "puntosGanados": 10,
  "preguntaCerrada": false,
  "quedanPreguntas": true,
  "puntuaciones": [
    { "id": "3f1c...", "nombre": "Carloz", "puntos": 10, "activo": true }
  ]
}
```

Errores:

| Código | Cuándo |
|--------|--------|
| `400` | Opción fuera de rango o cuerpo inválido |
| `401` | Token ausente o inválido |
| `403` | El jugador ya no participa |
| `404` | Partida inexistente |
| `409` | Partida no en curso, pregunta cerrada, ya respondió o no es su turno |

#### `POST /api/partidas/{id}/siguiente`

Avanza a la siguiente pregunta o finaliza la partida. Solo se permite cuando la
pregunta actual ya está cerrada.

- **Auth:** `X-Jugador-Token`
  - En multijugador: solo el anfitrión.
  - En individual: el jugador de la partida.
- **Body:** ninguno
- **Respuesta `200`:** `PartidaVista`

Errores: `401`, `403`, `404`, `409` (partida no en curso o pregunta aún no
cerrada).

#### `POST /api/partidas/{id}/saltar-turno`

Cierra la pregunta actual sin respuesta en una partida `POR_TURNOS`. El jugador
del turno recibe 0 puntos. La partida avanza sola a los 5 segundos o con
`siguiente`.

- **Auth:** `X-Jugador-Token` del anfitrión
- **Body:** ninguno
- **Respuesta `200`:** `PartidaVista`

Errores:

| Código | Cuándo |
|--------|--------|
| `401` | Token ausente o inválido |
| `403` | No es el anfitrión |
| `404` | Partida inexistente |
| `409` | No es `POR_TURNOS`, no está en curso o la pregunta ya está cerrada |

#### `POST /api/partidas/{id}/salir`

El jugador abandona la partida por su cuenta. Su token deja de funcionar.

- **Auth:** `X-Jugador-Token`
- **Body:** ninguno
- **Respuesta `200`:** `PartidaVista`

Errores: `401`, `403` (jugador inactivo), `404`, `409` (partida finalizada).

#### `POST /api/partidas/{id}/expulsar/{jugadorId}`

Expulsa a otro jugador. Solo multijugador y solo el anfitrión.

- **Auth:** `X-Jugador-Token` del anfitrión
- **Body:** ninguno
- **Respuesta `200`:** `PartidaVista`

Errores:

| Código | Cuándo |
|--------|--------|
| `400` | El anfitrión intenta expulsarse a sí mismo (debe usar `salir`) |
| `401` | Token ausente o inválido |
| `403` | No es el anfitrión |
| `404` | Partida o jugador inexistente |
| `409` | Partida individual o finalizada |

#### `GET /api/partidas/{id}/resultados`

Devuelve la clasificación y el ganador de una partida finalizada.

- **Auth:** pública

Respuesta `200` (`Resultado`):

```json
{
  "partidaId": "A1B2C3",
  "tipo": "MULTIJUGADOR",
  "modalidad": "TIEMPO_REAL",
  "fecha": "2026-12-06T20:30:00Z",
  "clasificacion": [
    { "id": "3f1c...", "nombre": "Carloz", "puntos": 30, "activo": true },
    { "id": "8a2d...", "nombre": "Ana", "puntos": 20, "activo": true }
  ],
  "ganador": "Carloz"
}
```

Errores:

| Código | Cuándo |
|--------|--------|
| `404` | Partida o resultados inexistentes |
| `409` | La partida aún no finaliza |

#### `GET /api/resultados`

Devuelve el historial de todas las partidas finalizadas.

- **Auth:** pública
- **Respuesta `200`:** lista de `Resultado` (puede ser `[]`)

---

### 8.4 Tiempo real (SSE)

#### `GET /api/partidas/{id}/eventos`

Abre un flujo Server-Sent Events con el estado de la partida.

- **Auth:** pública
- **Content-Type de respuesta:** `text/event-stream`
- **Evento:** `estado`
- **Datos:** JSON de `PartidaVista`

Al suscribirse se envía inmediatamente el estado actual. Después se emite un
evento `estado` cuando:

- se une un jugador,
- se inicia la partida,
- alguien responde,
- se cierra la pregunta (por respuestas o por tiempo),
- se avanza de pregunta,
- la partida finaliza,
- un jugador sale o es expulsado,
- se salta un turno.

Ejemplo en JavaScript:

```js
const BASE = "http://localhost:8080";
const id = "A1B2C3";

const origen = new EventSource(`${BASE}/api/partidas/${id}/eventos`);
origen.addEventListener("estado", (e) => {
  const partida = JSON.parse(e.data);
  // Actualizar la pantalla
  // Si cambió partida.preguntaActual, pedir GET /api/partidas/{id}/pregunta
});
```

Recomendaciones para el cliente:

- Cuando llegue un evento, actualiza la pantalla.
- Si cambió `preguntaActual`, solicita
  `GET /api/partidas/{id}/pregunta` para obtener la pregunta sin la respuesta.
- Calcula el contador visible en el navegador a partir de `segundosRestantes`.

Alternativa sin SSE: consultar `GET /api/partidas/{id}` cada segundo y comparar
`version`. Si cambió, hay novedades.

Errores: `404` (partida inexistente).

---

## 9. Modelos de datos

### `CrearPartidaRequest`

| Campo | Tipo | Obligatorio | Notas |
|-------|------|-------------|-------|
| `nombre` | string | Sí | Nombre del anfitrión |
| `tipo` | `TipoPartida` | Sí | `INDIVIDUAL` o `MULTIJUGADOR` |
| `modalidad` | `Modalidad` | No | Por defecto `TIEMPO_REAL`; solo multijugador |
| `totalPreguntas` | int | No | Por defecto `10` |
| `segundosPorPregunta` | int | No | Por defecto `20`; rango `5..120`; solo multijugador |
| `categorias` | string[] | No | Vacío o ausente = todas |
| `dificultad` | string | No | Vacío o ausente = todas |

### `SesionJugador`

| Campo | Tipo | Descripción |
|-------|------|-------------|
| `jugadorId` | string | UUID público del jugador |
| `token` | string | Token secreto del jugador |
| `partida` | `PartidaVista` | Estado de la partida |

### `PartidaVista`

| Campo | Tipo | Descripción |
|-------|------|-------------|
| `id` | string | Código de sala de 6 caracteres |
| `tipo` | `TipoPartida` | Tipo de partida |
| `modalidad` | `Modalidad` \| null | `null` en individual |
| `estado` | `EstadoPartida` | Estado actual |
| `anfitrionId` | string | `jugadorId` del anfitrión |
| `jugadores` | `JugadorVista[]` | Jugadores y puntuación |
| `preguntaActual` | int | Número de pregunta (0 si espera) |
| `totalPreguntas` | int | Total de preguntas de la partida |
| `turnoJugadorId` | string \| null | Turno actual en `POR_TURNOS` |
| `preguntaCerrada` | boolean | Si la pregunta actual está cerrada |
| `segundosPorPregunta` | int | Límite por pregunta (0 en individual) |
| `segundosRestantes` | long | Segundos restantes de la pregunta |
| `opcionCorrecta` | int \| null | Solo cuando la pregunta está cerrada |
| `version` | long | Contador que cambia con cada actualización |
| `categorias` | string[] | Filtros aplicados; vacío = todas |
| `dificultad` | string | Filtro aplicado; vacío = todas |

### `JugadorVista`

| Campo | Tipo | Descripción |
|-------|------|-------------|
| `id` | string | `jugadorId` |
| `nombre` | string | Nombre visible |
| `puntos` | int | Puntuación actual |
| `activo` | boolean | `false` si salió o fue expulsado |

### `PreguntaVista`

| Campo | Tipo | Descripción |
|-------|------|-------------|
| `numero` | int | Número de pregunta actual (1-based) |
| `total` | int | Total de preguntas |
| `texto` | string | Enunciado |
| `opciones` | string[] | Opciones |
| `categoria` | string | Categoría |
| `turnoJugadorId` | string \| null | Turno actual en `POR_TURNOS` |
| `respondieron` | string[] | `jugadorId` que ya respondieron |
| `segundosRestantes` | long | Segundos restantes |

### `RespuestaResultado`

| Campo | Tipo | Descripción |
|-------|------|-------------|
| `correcta` | boolean | Si la respuesta fue correcta |
| `opcionCorrecta` | int | Índice de la opción correcta |
| `puntosGanados` | int | Puntos obtenidos (10 o 0) |
| `preguntaCerrada` | boolean | Si la pregunta se cerró con esta respuesta |
| `quedanPreguntas` | boolean | Si hay más preguntas |
| `puntuaciones` | `JugadorVista[]` | Puntuaciones actuales |

### `Resultado`

| Campo | Tipo | Descripción |
|-------|------|-------------|
| `partidaId` | string | Código de la partida |
| `tipo` | `TipoPartida` | Tipo de partida |
| `modalidad` | `Modalidad` \| null | Modalidad |
| `fecha` | string (ISO-8601) | Fecha de finalización |
| `clasificacion` | `JugadorVista[]` | Ordenada por puntos descendente |
| `ganador` | string \| null | Nombre del ganador |

### `PreguntaAdminVista`

| Campo | Tipo | Descripción |
|-------|------|-------------|
| `id` | long | Identificador |
| `texto` | string | Enunciado |
| `opciones` | string[] | Cuatro opciones |
| `correcta` | int | Índice de la opción correcta |
| `categoria` | string | Categoría |
| `dificultad` | string | Dificultad |

### `PreguntaAleatoriaVista`

| Campo | Tipo | Descripción |
|-------|------|-------------|
| `id` | long | Identificador |
| `category` | string | Categoría (en inglés, tal como la devuelve la API) |
| `question` | string | Enunciado |
| `options` | string[] | Opciones en orden aleatorio |
| `difficulty` | string | Dificultad |

### `CategoriaVista`

| Campo | Tipo |
|-------|------|
| `id` | string |
| `nombre` | string |

### `PreguntaRequest`

| Campo | Tipo | Obligatorio |
|-------|------|-------------|
| `texto` | string | Sí |
| `opciones` | string[] (4) | Sí |
| `correcta` | int (`0..3`) | Sí |
| `categoria` | string | Sí |
| `dificultad` | string | No (`medium` por defecto) |

### `VerificarRequest` / `VerificarResultado`

```json
{ "preguntaId": 12, "respuesta": "París" }
```

```json
{ "correcta": true, "respuestaCorrecta": "París" }
```

### `ErrorRespuesta`

```json
{ "error": "Mensaje descriptivo" }
```

## 10. Reglas del juego

- Cada jugador puede responder una sola vez por pregunta. Un segundo intento
  responde `409` (`Ya respondiste esta pregunta`) y no suma puntos.
- Una respuesta correcta suma **10 puntos**. Incorrecta o sin responder suma 0.
- Responder con la pregunta cerrada responde `409`.
- En `POR_TURNOS` solo responde el jugador del turno (`turnoJugadorId`). El turno
  rota con cada pregunta. Otro jugador recibe `409` (`No es tu turno`).
- En `TIEMPO_REAL` todos responden la misma pregunta. Se cierra cuando todos
  respondieron o se acaba el tiempo.
- En multijugador cada pregunta tiene límite de tiempo. Al agotarse, se cierra
  sola y quien no respondió recibe 0 puntos.
- En multijugador, 5 segundos después de cerrarse una pregunta la partida avanza
  sola a la siguiente (o finaliza). El anfitrión puede adelantarlo con
  `siguiente`.
- En individual no hay límite de tiempo ni avance automático: se avanza con
  `siguiente`.
- Salir y expulsar en la sala de espera elimina al jugador de la lista. Durante
  la partida el jugador queda con `activo: false`, conserva sus puntos en la
  clasificación y deja de contar para los turnos y para el cierre de la pregunta.
- Si sale el anfitrión, el rol pasa al primer jugador activo.
- Si en una partida en curso quedan menos de 2 jugadores activos, la partida
  finaliza y guarda resultados.
- Si sale el jugador al que le tocaba responder en `POR_TURNOS`, la pregunta se
  cierra de inmediato. En `TIEMPO_REAL`, si los que quedan ya respondieron, la
  pregunta se cierra.
- Si sale una persona en una partida individual, la partida se elimina y no se
  guardan resultados.
- Máximo 8 jugadores por sala; mínimo 2 jugadores activos para iniciar una
  partida multijugador.

## 11. Flujos de ejemplo

### 11.1 Partida individual

```bash
# 1. Crear la partida
curl -X POST http://localhost:8080/api/partidas \
  -H "Content-Type: application/json" \
  -d '{"nombre":"Carloz","tipo":"INDIVIDUAL","totalPreguntas":3,"categorias":["Ciencia"]}'

# 2. Consultar la pregunta actual
curl http://localhost:8080/api/partidas/A1B2C3/pregunta

# 3. Responder (reemplaza TOKEN por el token devuelto al crear)
curl -X POST http://localhost:8080/api/partidas/A1B2C3/responder \
  -H "Content-Type: application/json" \
  -H "X-Jugador-Token: TOKEN" \
  -d '{"opcion":2}'

# 4. Avanzar a la siguiente pregunta
curl -X POST http://localhost:8080/api/partidas/A1B2C3/siguiente \
  -H "X-Jugador-Token: TOKEN"

# 5. Al terminar, consultar resultados
curl http://localhost:8080/api/partidas/A1B2C3/resultados
```

### 11.2 Partida multijugador en tiempo real

```bash
# 1. El anfitrión crea la sala
curl -X POST http://localhost:8080/api/partidas \
  -H "Content-Type: application/json" \
  -d '{"nombre":"Carloz","tipo":"MULTIJUGADOR","modalidad":"TIEMPO_REAL","totalPreguntas":5,"segundosPorPregunta":20}'

# 2. Otro jugador se une
curl -X POST http://localhost:8080/api/partidas/A1B2C3/unirse \
  -H "Content-Type: application/json" \
  -d '{"nombre":"Ana"}'

# 3. El anfitrión inicia la partida
curl -X POST http://localhost:8080/api/partidas/A1B2C3/iniciar \
  -H "X-Jugador-Token: TOKEN_ANFITRION"

# 4. Cada jugador responde con su propio token
curl -X POST http://localhost:8080/api/partidas/A1B2C3/responder \
  -H "Content-Type: application/json" \
  -H "X-Jugador-Token: TOKEN_ANA" \
  -d '{"opcion":1}'

# 5. El anfitrión adelanta la siguiente pregunta (opcional)
curl -X POST http://localhost:8080/api/partidas/A1B2C3/siguiente \
  -H "X-Jugador-Token: TOKEN_ANFITRION"
```

Escucha del estado en vivo:

```js
const origen = new EventSource("http://localhost:8080/api/partidas/A1B2C3/eventos");
origen.addEventListener("estado", (e) => console.log(JSON.parse(e.data)));
```

## 12. Datos iniciales

Al arrancar, `DatosIniciales` carga **136 preguntas** si no existen. Las
categorías sembradas son:

- Geografía
- Historia
- Ciencia
- Tecnología
- Arte
- Literatura
- Deportes
- Naturaleza
- Matemáticas
- Cultura

Cada pregunta tiene 4 opciones, una respuesta correcta y una dificultad. Si una
pregunta ya existe por su texto, no se duplica; si cambió la dificultad, se
actualiza.

## 13. Solución de problemas

| Síntoma | Causa probable | Solución |
|---------|----------------|----------|
| `Communications link failure` / `Connection refused` | MySQL no está activo o `DB_URL` es incorrecta | Inicia MySQL y revisa `DB_URL` |
| `Access denied for user` | Usuario o contraseña incorrectos | Revisa `DB_USERNAME` y `DB_PASSWORD` |
| `401` en `/api/preguntas` | `TRIVIA_ADMIN_KEY` vacía o cabecera ausente/incorrecta | Define la variable y envía `X-Admin-Key` |
| `401` al responder | Falta `X-Jugador-Token` o el token no es válido | Usa el token devuelto al crear/unirse |
| `403` | Acción de anfitrión desde otra cuenta o jugador inactivo | Usa la cuenta del anfitrión o vuelve a unirte |
| `409` | Acción incompatible con el estado (ya respondió, no es su turno, sala llena, etc.) | Lee el mensaje de `error` y ajusta el flujo |
| `400` con `Cuerpo de la petición inválido` | JSON mal formado o enum inválido | Revisa el JSON y los valores permitidos |
| `404` en `/api/preguntas/aleatorias` | No hay preguntas para esos filtros | Quita filtros o crea preguntas |
| Error de CORS | Origen no permitido | La configuración actual permite todos; revisa `CorsConfig` |

## 14. Estructura del proyecto

```text
trivia-apirest/
├── pom.xml
├── README.md
├── DOCUMENTACION.md
└── src/main/
    ├── java/com/trivia/
    │   ├── TriviaApplication.java
    │   ├── config/
    │   │   ├── CorsConfig.java
    │   │   └── DatosIniciales.java
    │   ├── controller/
    │   │   ├── CategoriaController.java
    │   │   ├── ManejadorErrores.java
    │   │   ├── PartidaController.java
    │   │   └── PreguntaController.java
    │   ├── dto/
    │   │   └── Dtos.java
    │   ├── model/
    │   │   ├── EstadoPartida.java
    │   │   ├── Jugador.java
    │   │   ├── Modalidad.java
    │   │   ├── Partida.java
    │   │   ├── Pregunta.java
    │   │   ├── PreguntaEntity.java
    │   │   └── TipoPartida.java
    │   ├── repository/
    │   │   └── PreguntaRepository.java
    │   └── service/
    │       ├── BancoPreguntas.java
    │       ├── NotificadorPartidas.java
    │       └── PartidaService.java
    └── resources/
        ├── application.properties.example
        └── application.properties   # local, no versionado
```

## 15. Seguridad

- **No versionar secretos:** `application.properties` está en `.gitignore`.
  Usa `application.properties.example` o variables de entorno.
- **Rotar credenciales:** si una clave o contraseña estuvo en el historial de
  Git, considérala comprometida y cámbiala.
- **Token de jugador:** es secreto. El `jugadorId` es público y no autoriza
  acciones.
- **Respuestas correctas:** no se exponen en `/api/preguntas/aleatorias` ni en
  `/api/partidas/{id}/pregunta`. Solo se conocen al responder/verificar o cuando
  la pregunta se cierra (`opcionCorrecta`).
- **CORS:** la configuración actual permite cualquier origen
  (`allowedOriginPatterns("*")`). Restríngelo antes de exponer la API
  públicamente.
- **TLS:** en desarrollo se usa HTTP; usa HTTPS detrás de un proxy en producción.
