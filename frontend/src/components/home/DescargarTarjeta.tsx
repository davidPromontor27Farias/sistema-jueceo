"use client";

import { useState } from "react";
import type { RefObject } from "react";

// Botón "Descargar para IG Stories": exporta SOLO el nodo que se le pasa en
// `objetivoRef` (la cara frontal de la tarjeta, nunca el reverso) a PNG.
// Sigue el mismo patrón que la descarga del pase en
// frontend/src/app/registro/exito/PaseConfirmado.tsx: import dinámico de la
// librería pesada, blob en memoria, <a download> creado al vuelo. A
// diferencia de ese caso (PDF con @react-pdf/renderer), aquí usamos
// html-to-image porque lo que se exporta es el DOM ya renderizado, no un
// documento aparte.
//
// Las fotos de los competidores son de Cloudinary y se cargan con
// crossOrigin="anonymous" (ver TarjetaPodio.tsx) — html-to-image necesita
// eso para poder inlinearlas sin dejar el canvas "tainted".
export default function DescargarTarjeta({
    objetivoRef,
    nombreArchivo,
}: {
    objetivoRef: RefObject<HTMLElement | null>;
    nombreArchivo: string;
}) {
    const [generando, setGenerando] = useState(false);

    async function manejarDescarga() {
        const nodo = objetivoRef.current;
        if (!nodo) return;

        setGenerando(true);
        try {
            const { toBlob } = await import("html-to-image");
            const blob = await toBlob(nodo, {
                pixelRatio: 2,
                backgroundColor: "#0a0a0a",
                // html-to-image resuelve cada <img> con fetch() propio, no
                // alcanza con crossOrigin en el <img> — sin esto, en un
                // navegador exigente las fotos de Cloudinary pueden salir
                // en blanco en vez de lanzar error.
                fetchRequestInit: { mode: "cors" },
                // Por si en el futuro se agrega algún control dentro de la
                // cara frontal (hoy no hay ninguno) — nunca debe salir en la
                // imagen exportada.
                filter: (elemento) =>
                    !(elemento instanceof HTMLElement && elemento.dataset.noCaptura !== undefined),
            });
            if (!blob) return;

            const url = URL.createObjectURL(blob);
            const enlace = document.createElement("a");
            enlace.href = url;
            enlace.download = nombreArchivo;
            document.body.appendChild(enlace);
            enlace.click();
            enlace.remove();
            // Revoke inmediato puede abortar la descarga en Safari; se
            // libera la memoria un poco después, cuando ya se disparó.
            window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
        } catch (error) {
            console.error("Error al generar la imagen de la tarjeta", error);
        } finally {
            setGenerando(false);
        }
    }

    return (
        <button
            type="button"
            onClick={manejarDescarga}
            disabled={generando}
            data-no-captura
            className="w-full rounded-sm border border-boss-border bg-boss-black/60 px-3 py-2 font-display text-xs uppercase tracking-wide text-white transition-colors hover:border-white disabled:cursor-wait disabled:opacity-50"
        >
            {generando ? "Generando..." : "Descargar para IG Stories"}
        </button>
    );
}
