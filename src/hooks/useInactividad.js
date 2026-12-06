// src/hooks/useInactividad.js
import { useEffect, useRef } from "react";

// Tiempo máximo con la pestaña oculta antes de sacar al jugador
const TIEMPO_OCULTO_MS = 2 * 60 * 1000;
// Tiempo máximo sin interacción (ratón, teclado, toques o scroll)
const TIEMPO_SIN_INTERACCION_MS = 5 * 60 * 1000;

const EVENTOS_ACTIVIDAD = [
    "mousemove",
    "mousedown",
    "keydown",
    "wheel",
    "touchstart",
    "pointerdown",
    "scroll"
];

// Ejecuta onInactivo cuando la pestaña lleva mucho tiempo oculta o el usuario
// pasa demasiado tiempo sin interactuar con la página.
export default function useInactividad(onInactivo, { activo = true } = {}) {
    const onInactivoRef = useRef(onInactivo);

    useEffect(() => {
        onInactivoRef.current = onInactivo;
    }, [onInactivo]);

    useEffect(() => {
        if (!activo) return undefined;

        let temporizadorOculto = null;
        let temporizadorInactividad = null;
        let disparado = false;

        const limpiarTemporizadores = () => {
            if (temporizadorOculto !== null) {
                clearTimeout(temporizadorOculto);
                temporizadorOculto = null;
            }
            if (temporizadorInactividad !== null) {
                clearTimeout(temporizadorInactividad);
                temporizadorInactividad = null;
            }
        };

        const disparar = () => {
            if (disparado) return;
            disparado = true;
            limpiarTemporizadores();
            if (onInactivoRef.current) onInactivoRef.current();
        };

        const reiniciarInactividad = () => {
            if (temporizadorInactividad !== null) {
                clearTimeout(temporizadorInactividad);
            }
            temporizadorInactividad = setTimeout(
                disparar,
                TIEMPO_SIN_INTERACCION_MS
            );
        };

        const programarOculto = () => {
            if (temporizadorOculto !== null) {
                clearTimeout(temporizadorOculto);
                temporizadorOculto = null;
            }
            if (document.hidden) {
                temporizadorOculto = setTimeout(disparar, TIEMPO_OCULTO_MS);
            }
        };

        const manejarVisibilidad = () => {
            programarOculto();
            reiniciarInactividad();
        };

        const manejarActividad = () => {
            if (document.hidden) return;
            reiniciarInactividad();
        };

        programarOculto();
        reiniciarInactividad();

        document.addEventListener("visibilitychange", manejarVisibilidad);
        EVENTOS_ACTIVIDAD.forEach((evento) =>
            window.addEventListener(evento, manejarActividad, { passive: true })
        );

        return () => {
            limpiarTemporizadores();
            document.removeEventListener("visibilitychange", manejarVisibilidad);
            EVENTOS_ACTIVIDAD.forEach((evento) =>
                window.removeEventListener(evento, manejarActividad)
            );
        };
    }, [activo]);
}
