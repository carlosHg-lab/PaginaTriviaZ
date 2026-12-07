// src/hooks/useInactividad.js
import { useEffect, useRef } from "react";

// Tiempo máximo con la pestaña oculta o la ventana sin foco antes de cerrar sesión
const TIEMPO_OCULTO_MS = 3 * 60 * 1000;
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

// Ejecuta onInactivo cuando la pestaña lleva mucho tiempo oculta/sin foco o el
// usuario pasa demasiado tiempo sin interactuar con la página.
export default function useInactividad(onInactivo, { activo = true } = {}) {
    const onInactivoRef = useRef(onInactivo);

    useEffect(() => {
        onInactivoRef.current = onInactivo;
    }, [onInactivo]);

    useEffect(() => {
        if (!activo) return undefined;

        let temporizadorOculto = null;
        let temporizadorInactividad = null;
        let ocultoDesde = null;
        let disparado = false;

        // Se considera "fuera" tanto si la pestaña está oculta como si la ventana
        // perdió el foco (cambio a otra ventana/aplicación).
        const estaFuera = () => document.hidden || !document.hasFocus();

        const limpiarTemporizadorOculto = () => {
            if (temporizadorOculto !== null) {
                clearTimeout(temporizadorOculto);
                temporizadorOculto = null;
            }
        };

        const limpiarTemporizadores = () => {
            limpiarTemporizadorOculto();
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
            limpiarTemporizadorOculto();

            if (!estaFuera()) {
                ocultoDesde = null;
                return;
            }

            if (ocultoDesde === null) ocultoDesde = Date.now();

            // Si ya se superó el límite (el navegador suspendió el timer en
            // segundo plano), se dispara de inmediato.
            const restante = TIEMPO_OCULTO_MS - (Date.now() - ocultoDesde);
            if (restante <= 0) {
                disparar();
                return;
            }

            temporizadorOculto = setTimeout(disparar, restante);
        };

        const manejarCambioEstado = () => {
            if (estaFuera()) {
                programarOculto();
                return;
            }

            // Al volver a estar visible/en foco: si estuvo fuera más del límite,
            // se cierra igualmente (no se cancela el tiempo ya cumplido).
            const transcurrido =
                ocultoDesde !== null ? Date.now() - ocultoDesde : 0;
            limpiarTemporizadorOculto();
            ocultoDesde = null;
            if (transcurrido >= TIEMPO_OCULTO_MS) {
                disparar();
                return;
            }
            reiniciarInactividad();
        };

        const manejarActividad = () => {
            if (estaFuera()) return;
            reiniciarInactividad();
        };

        programarOculto();
        reiniciarInactividad();

        document.addEventListener("visibilitychange", manejarCambioEstado);
        window.addEventListener("focus", manejarCambioEstado);
        window.addEventListener("blur", manejarCambioEstado);
        EVENTOS_ACTIVIDAD.forEach((evento) =>
            window.addEventListener(evento, manejarActividad, { passive: true })
        );

        return () => {
            limpiarTemporizadores();
            document.removeEventListener("visibilitychange", manejarCambioEstado);
            window.removeEventListener("focus", manejarCambioEstado);
            window.removeEventListener("blur", manejarCambioEstado);
            EVENTOS_ACTIVIDAD.forEach((evento) =>
                window.removeEventListener(evento, manejarActividad)
            );
        };
    }, [activo]);
}
