"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import type { PodioCategoria as PodioCategoriaData } from "@/data/resultados2026";
import TarjetaPodio from "./TarjetaPodio";

function IconoFlecha({ direccion }: { direccion: "izquierda" | "derecha" }) {
    return (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2.5}>
            <path
                d={direccion === "izquierda" ? "M15 6l-6 6 6 6" : "M9 6l6 6-6 6"}
                strokeLinecap="round"
                strokeLinejoin="round"
            />
        </svg>
    );
}

// Cuántas veces se repite la lista de categorías para simular un carrusel
// infinito: 3 copias seguidas, se arranca scrolleado a la copia del medio y
// cada vez que el scroll se acerca a la copia vecina se salta en silencio
// una copia completa hacia el lado opuesto (misma posición relativa, mismo
// contenido — el salto es invisible porque las 3 copias son idénticas).
const COPIAS = 3;

export default function CarruselPodios({ podios }: { podios: PodioCategoriaData[] }) {
    const refScroller = useRef<HTMLDivElement>(null);
    const anchoCopiaRef = useRef(0);
    const corrigiendoRef = useRef(false);

    const items = useMemo(
        () =>
            Array.from({ length: COPIAS }).flatMap((_, copia) =>
                podios.map((podio) => ({ podio, key: `${podio.categoria}-${copia}` })),
            ),
        [podios],
    );

    // Arranca scrolleado al inicio de la copia del medio, antes del primer
    // paint (useLayoutEffect) para que no se note el salto.
    useLayoutEffect(() => {
        const nodo = refScroller.current;
        if (!nodo) return;
        const anchoCopia = nodo.scrollWidth / COPIAS;
        anchoCopiaRef.current = anchoCopia;
        nodo.scrollLeft = anchoCopia;
    }, [items]);

    useEffect(() => {
        const nodo = refScroller.current;
        if (!nodo) return;

        function alDesplazar() {
            if (corrigiendoRef.current || !nodo) return;
            const anchoCopia = anchoCopiaRef.current;
            if (anchoCopia === 0) return;

            if (nodo.scrollLeft < anchoCopia * 0.5) {
                corrigiendoRef.current = true;
                nodo.scrollLeft += anchoCopia;
                requestAnimationFrame(() => {
                    corrigiendoRef.current = false;
                });
            } else if (nodo.scrollLeft > anchoCopia * 1.5) {
                corrigiendoRef.current = true;
                nodo.scrollLeft -= anchoCopia;
                requestAnimationFrame(() => {
                    corrigiendoRef.current = false;
                });
            }
        }

        nodo.addEventListener("scroll", alDesplazar, { passive: true });
        return () => nodo.removeEventListener("scroll", alDesplazar);
    }, []);

    function desplazar(direccion: 1 | -1) {
        const nodo = refScroller.current;
        if (!nodo) return;
        const prefiereMovimientoReducido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        nodo.scrollBy({
            left: direccion * nodo.clientWidth * 0.8,
            behavior: prefiereMovimientoReducido ? "auto" : "smooth",
        });
    }

    return (
        <div className="relative mt-6 w-full">
            <button
                type="button"
                onClick={() => desplazar(-1)}
                aria-label="Ver categorías anteriores"
                className="absolute left-0 top-1/2 z-10 -translate-y-1/2 rounded-full border border-boss-border bg-boss-black/70 p-2 text-white transition-colors hover:border-boss-red sm:-left-4"
            >
                <IconoFlecha direccion="izquierda" />
            </button>
            <button
                type="button"
                onClick={() => desplazar(1)}
                aria-label="Ver categorías siguientes"
                className="absolute right-0 top-1/2 z-10 -translate-y-1/2 rounded-full border border-boss-border bg-boss-black/70 p-2 text-white transition-colors hover:border-boss-red sm:-right-4"
            >
                <IconoFlecha direccion="derecha" />
            </button>

            <div
                ref={refScroller}
                className="flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain px-10 py-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
                {items.map(({ podio, key }) => (
                    <TarjetaPodio key={key} podio={podio} />
                ))}
            </div>
        </div>
    );
}
