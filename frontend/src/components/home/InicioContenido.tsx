"use client";

import { useEffect, useRef, useState } from "react";
import { FECHA_EDICION_2026, PODIOS_2026 } from "@/data/resultados2026";
import CarruselPodios from "./CarruselPodios";

type Edicion = "2026" | "2027";

export default function InicioContenido() {
    // 2026 activo por default: es la edición cerrada con resultados reales,
    // lo que cualquiera que entre a thebossbreaking.com quiere ver primero.
    const [edicion, setEdicion] = useState<Edicion>("2026");

    // Animación de entrada (ver .animate-section-in en globals.css, ya usada
    // en RegistroWizard) disparada una sola vez cuando este contenedor entra
    // al viewport al hacer scroll, en vez de jugarse siempre al montar.
    const [visible, setVisible] = useState(false);
    const refContenedor = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const nodo = refContenedor.current;
        if (!nodo) return;

        const observador = new IntersectionObserver(
            ([entrada]) => {
                if (entrada.isIntersecting) {
                    setVisible(true);
                    observador.disconnect();
                }
            },
            { threshold: 0.2 },
        );
        observador.observe(nodo);
        return () => observador.disconnect();
    }, []);

    return (
        <div
            ref={refContenedor}
            className={`mt-6 flex w-full flex-1 flex-col ${visible ? "animate-section-in" : "opacity-0"}`}
        >
            <div className="flex shrink-0 flex-wrap justify-start gap-2">
                {(["2026", "2027"] as const).map((anio) => (
                    <button
                        key={anio}
                        type="button"
                        onClick={() => setEdicion(anio)}
                        className={[
                            "rounded-full border px-4 py-1.5 font-display text-xs uppercase tracking-wide transition-colors sm:text-sm",
                            anio === edicion
                                ? "border-boss-red bg-boss-red text-white shadow-[0_0_16px_rgba(226,9,26,0.6)]"
                                : "border-boss-border text-boss-gray hover:border-boss-red hover:text-white",
                        ].join(" ")}
                    >
                        {anio}
                    </button>
                ))}
            </div>

            {edicion === "2026" && (
                <div className="mx-auto mt-8 w-full max-w-6xl pb-10">
                    <p className="text-center font-display text-xs uppercase tracking-[0.3em] text-boss-gray sm:text-sm">
                        {FECHA_EDICION_2026}
                    </p>
                    <CarruselPodios podios={PODIOS_2026} />
                </div>
            )}

            {edicion === "2027" && (
                <div className="mx-auto mt-16 flex w-full max-w-xl flex-col items-center pb-10 text-center">
                    <h2
                        className="font-display text-4xl uppercase italic leading-none text-white sm:text-6xl"
                        style={{
                            WebkitTextStroke: "1.5px var(--color-boss-red)",
                            textShadow: "0 0 18px var(--color-boss-red), 0 0 40px var(--color-boss-red)",
                        }}
                    >
                        Próximamente
                    </h2>
                </div>
            )}
        </div>
    );
}
