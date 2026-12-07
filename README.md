<p align="center">
  <img src="src/assets/nightlogo.jpeg" alt="Trivia Z" width="220" />
</p>

<h1 align="center">Trivia Z</h1>

<p align="center">
  <strong>Juega, compite y aprende.</strong><br />
  SPA de trivia con partidas individuales y multijugador en tiempo real.
</p>

<p align="center">
  <a href="https://carlosHg-lab.github.io/PaginaTriviaZ/">
    <img alt="Demo en vivo" src="https://img.shields.io/badge/Demo-En%20vivo-2ea44f?style=for-the-badge&amp;logo=github&amp;logoColor=white" />
  </a>
  <a href="https://github.com/carlosHg-lab/ApiTrivia">
    <img alt="API Trivia" src="https://img.shields.io/badge/API-Trivia%20API-6C63FF?style=for-the-badge&amp;logo=springboot&amp;logoColor=white" />
  </a>
  <a href="DOCUMENTACION.md">
    <img alt="Documentación" src="https://img.shields.io/badge/Docs-DOCUMENTACION.md-0ea5e9?style=for-the-badge&amp;logo=readthedocs&amp;logoColor=white" />
  </a>
</p>

<p align="center">
  <img alt="React" src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&amp;logo=react&amp;logoColor=white" />
  <img alt="Vite" src="https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&amp;logo=vite&amp;logoColor=white" />
  <img alt="JavaScript" src="https://img.shields.io/badge/JavaScript-ES6+-F7DF1E?style=flat-square&amp;logo=javascript&amp;logoColor=black" />
  <img alt="CSS3" src="https://img.shields.io/badge/CSS3-BEM-1572B6?style=flat-square&amp;logo=css3&amp;logoColor=white" />
  <img alt="Node" src="https://img.shields.io/badge/Node-20.19%2B-339933?style=flat-square&amp;logo=nodedotjs&amp;logoColor=white" />
  <img alt="GitHub Pages" src="https://img.shields.io/badge/Deploy-GitHub%20Pages-181717?style=flat-square&amp;logo=github&amp;logoColor=white" />
</p>

---

## Descripción

**Trivia Z** es una aplicación web tipo SPA (Single Page Application) para jugar trivia en solitario o con amigos. El frontend está construido con **React 19** y **Vite 8**, consume una API REST propia y recibe el estado de las partidas multijugador en tiempo real mediante **Server-Sent Events (SSE)**.

La interfaz incluye modo claro y oscuro, diseño responsivo, filtros por categoría y dificultad, temporizador por pregunta, clasificación final e historial de partidas.

> **Demo en vivo:** [https://carlosHg-lab.github.io/PaginaTriviaZ/](https://carlosHg-lab.github.io/PaginaTriviaZ/)

| Recurso | Enlace |
| --- | --- |
| Demo | [carlosHg-lab.github.io/PaginaTriviaZ](https://carlosHg-lab.github.io/PaginaTriviaZ/) |
| Repositorio del frontend | [carlosHg-lab/PaginaTriviaZ](https://github.com/carlosHg-lab/PaginaTriviaZ) |
| Repositorio de la API | [carlosHg-lab/ApiTrivia](https://github.com/carlosHg-lab/ApiTrivia) |
| Documentación de la API | [DOCUMENTACION.md](DOCUMENTACION.md) |

---

## Características

- **Partidas individuales** con configuración de cantidad de preguntas, categorías y dificultad.
- **Partidas multijugador** de 2 a 8 jugadores con sala de espera y código de acceso.
- **Dos modalidades multijugador:** `TIEMPO_REAL` (todos responden a la vez) y `POR_TURNOS` (rotación por jugador).
- **Tiempo real con SSE:** jugadores, turnos, temporizador, respuestas y cierre de pregunta se actualizan en vivo.
- **Respaldo por polling:** si la conexión SSE se interrumpe, el estado se sincroniza consultando la versión de la partida.
- **Filtros por categoría y dificultad** (`easy`, `medium`, `hard`) y entre 1 y 50 preguntas por partida.
- **Puntuación, clasificación, ganador e historial global** de partidas finalizadas.
- **Tema claro y oscuro** persistente y diseño responsivo con CSS puro.
- **Accesibilidad:** HTML semántico, atributos ARIA, alertas accesibles y diálogos de confirmación.
- **Cierre de sesión por inactividad** con salida automática de la partida.

---

## Stack tecnológico

| Área | Tecnología |
| --- | --- |
| Interfaz | React 19 y React DOM |
| Empaquetado y desarrollo | Vite 8 con `@vitejs/plugin-react` |
| Lenguaje | JavaScript (ES6+, módulos ES), HTML5 y CSS3 |
| Tiempo real | Server-Sent Events con `event-source-polyfill` |
| Peticiones HTTP | API nativa `fetch` (sin Axios) |
| Estilos | CSS puro, metodología BEM, variables CSS, Flexbox y Grid |
| Calidad de código | ESLint con reglas de React Hooks y React Refresh |
| Optimización | React Compiler (`babel-plugin-react-compiler`) |
| Despliegue | `gh-pages` en GitHub Pages |

---

## Arquitectura

La aplicación sigue un flujo de datos unidireccional: el estado compartido vive en `App.jsx` y se distribuye a los componentes mediante props; los cambios suben a través de callbacks. Las vistas no llaman a `fetch` directamente, sino a la capa de servicios.

```text
Usuario
   │
   ▼
Componentes React (components/)
   │
   ▼
Servicios (services/) ──► config/api.js ──► API REST
   │                              │
   └── eventService.js ───────────┴──► SSE (/api/partidas/{id}/eventos)
```

- `components/` contiene las pantallas y subcomponentes del flujo de juego.
- `services/` concentra la comunicación con el backend.
- `config/api.js` centraliza la URL base, las peticiones HTTP y la conexión SSE.
- `hooks/` incluye lógica reutilizable, como la detección de inactividad.
- `styles/` guarda una hoja de estilos por componente.

---

## Comenzar en local

### Requisitos previos

- **Node.js 20.19+** o **22.12+** (requerido por Vite 8).
- **npm**.
- **Git** para clonar el repositorio.
- Una instancia de la API de Trivia en ejecución o una URL pública del backend.

Verifica las versiones instaladas:

```bash
node -v
npm -v
```

### Instalación

```bash
git clone https://github.com/carlosHg-lab/PaginaTriviaZ.git
cd PaginaTriviaZ
npm install
```

### Variables de entorno

Copia la plantilla y crea tu archivo `.env` en la raíz:

```bash
cp .env.example .env
# En Windows (CMD): copy .env.example .env
```

Edita `.env` y define la URL base del backend:

```env
VITE_API_BASE_URL=https://tu-api-de-ejemplo.com
```

| Variable | Descripción | Obligatoria |
| --- | --- | --- |
| `VITE_API_BASE_URL` | URL base de la API REST usada en producción y en la compilación. | Sí |

> El prefijo `VITE_` es obligatorio para que Vite exponga la variable al cliente. El archivo `.env` está excluido del control de versiones; usa `.env.example` como plantilla y nunca subas claves reales.

En desarrollo, las peticiones pasan por el proxy de Vite definido en `vite.config.js` para evitar problemas de CORS. Para trabajar contra una API local, cambia el `target` del proxy a `http://localhost:8080`. En producción se utiliza directamente `VITE_API_BASE_URL`.

### Ejecutar

```bash
npm run dev
```

La aplicación estará disponible en [http://localhost:5173](http://localhost:5173).

---

## Scripts disponibles

| Comando | Descripción |
| --- | --- |
| `npm run dev` | Inicia el servidor de desarrollo con recarga en caliente. |
| `npm run build` | Genera la versión optimizada para producción en `dist/`. |
| `npm run preview` | Sirve localmente el contenido de `dist/` para revisar la compilación. |
| `npm run lint` | Analiza el código con ESLint. |
| `npm run deploy` | Compila y publica `dist/` en la rama `gh-pages` de GitHub Pages. |

---

## Estructura del proyecto

```text
PaginaTriviaZ/
├── public/                      # Recursos estáticos servidos sin procesar
├── src/
│   ├── assets/                  # Imágenes y logotipos
│   ├── components/
│   │   ├── GameBoardParts/      # Subcomponentes del tablero de juego
│   │   │   ├── DeckProgress.jsx
│   │   │   ├── FeedbackPanel.jsx
│   │   │   ├── GameHud.jsx
│   │   │   ├── OptionsList.jsx
│   │   │   ├── QuestionCard.jsx
│   │   │   └── Scoreboard.jsx
│   │   ├── ConfirmDialog.jsx    # Diálogo modal de confirmación
│   │   ├── GameBoard.jsx        # Tablero activo de preguntas y temporizador
│   │   ├── History.jsx          # Historial de partidas jugadas
│   │   ├── Lobby.jsx            # Sala de espera multijugador
│   │   ├── Menu.jsx             # Configuración de partida y salas
│   │   ├── Results.jsx          # Resumen de puntajes y ganador
│   │   └── UserLogin.jsx        # Registro inicial del apodo
│   ├── config/
│   │   └── api.js               # URL base, peticiones HTTP y SSE
│   ├── hooks/
│   │   └── useInactividad.js    # Detección de inactividad del usuario
│   ├── services/
│   │   ├── eventService.js      # Conexión SSE
│   │   ├── partidaService.js    # Endpoints de partidas
│   │   ├── partidaUtils.js      # Utilidades de partidas
│   │   └── resultadoService.js  # Historial y resultados
│   ├── styles/                  # Una hoja CSS por componente (BEM)
│   ├── App.css                  # Estilos generales y variables de tema
│   ├── App.jsx                  # Componente raíz y estado global
│   ├── index.css                # Estilos base globales
│   └── main.jsx                 # Punto de entrada de React
├── .env.example                 # Plantilla de variables de entorno
├── .gitignore
├── index.html
├── package.json
└── vite.config.js               # Configuración de Vite y proxy
```

---

## Integración con la API

El frontend consume la **Trivia API**, una API REST propia documentada en [DOCUMENTACION.md](DOCUMENTACION.md). El backend está disponible en [carlosHg-lab/ApiTrivia](https://github.com/carlosHg-lab/ApiTrivia).

### Endpoints principales

| Método | Endpoint | Uso |
| --- | --- | --- |
| `GET` | `/api/categorias` | Cargar las categorías disponibles. |
| `POST` | `/api/partidas` | Crear una partida individual o una sala multijugador. |
| `POST` | `/api/partidas/{id}/unirse` | Unirse a una sala existente. |
| `GET` | `/api/partidas/{id}` | Consultar el estado actual de la partida. |
| `GET` | `/api/partidas/{id}/pregunta` | Obtener la pregunta actual. |
| `POST` | `/api/partidas/{id}/responder` | Enviar una respuesta. |
| `GET` | `/api/partidas/{id}/eventos` | Recibir actualizaciones en vivo por SSE. |
| `GET` | `/api/resultados` | Consultar el historial global de partidas. |

La referencia completa de parámetros, cuerpos, respuestas y errores está en [DOCUMENTACION.md](DOCUMENTACION.md).

### Autenticación

Al crear una partida o unirse a una sala, la API devuelve un `jugadorId` público y un `token` secreto. El frontend conserva el token únicamente en memoria y lo envía en la cabecera `X-Jugador-Token` en las acciones que lo requieren (`iniciar`, `responder`, `siguiente`, `saltar-turno`, `salir` y `expulsar`). Los endpoints de administración no se utilizan desde esta aplicación.

### Tiempo real

`eventService.js` abre una conexión SSE contra `/api/partidas/{id}/eventos`. Como respaldo, `Lobby.jsx` y `GameBoard.jsx` consultan periódicamente `GET /api/partidas/{id}` y aplican el estado solo cuando cambia el campo `version`. Así la partida sigue funcionando si el túnel o la conexión SSE se interrumpen.

---

## Despliegue en GitHub Pages

El proyecto está configurado con la ruta base `/PaginaTriviaZ/` en `vite.config.js`. Para publicar una nueva versión:

```bash
npm run deploy
```

El script `predeploy` ejecuta `npm run build` automáticamente y `gh-pages` publica el contenido de `dist/` en la rama `gh-pages`.

> Si haces un fork o cambias el nombre del repositorio, actualiza la propiedad `base` en `vite.config.js` con la nueva ruta.

---

## Documentación adicional

- [Documentación completa de la API](DOCUMENTACION.md)
- [README de la API](https://github.com/carlosHg-lab/ApiTrivia#readme)
- [Repositorio del backend](https://github.com/carlosHg-lab/ApiTrivia)

---

Proyecto desarrollado con fines académicos y de aprendizaje.

<p align="center">
  Hecho con React y Vite.
</p>
