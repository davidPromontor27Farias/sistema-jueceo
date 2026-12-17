"use client";

import { useRef, useState } from "react";
import type { CompetidorPodio, PodioCategoria as PodioCategoriaData } from "@/data/resultados2026";
import { obtenerAcentoCategoria } from "./acentosCategoria";
import DescargarTarjeta from "./DescargarTarjeta";

// Tarjeta de podio del home, formato 9:16 estilo "pieza coleccionable de
// jam callejero" — ver frontend/src/components/home/CarruselPodios.tsx para
// el carrusel que las monta. Cada tarjeta tiene dos caras con flip 3D:
//   - Frente: solo nombres y fotos (sin puntaje ni folio, a propósito).
//   - Reverso ("Battle Breakdown"): el puntaje real de Final y de la
//     Semifinal que definió el 3er lugar, más el botón de descarga.
// El flip usa las utilidades 3D nativas de Tailwind 4 (perspective-*,
// transform-3d, rotate-y-*, backface-hidden) — no hace falta CSS a mano
// para eso, solo para el holográfico y el grano (ver globals.css).

// Ante empate de bronce (ver comentario en resultados2026.ts), el FRENTE
// muestra solo a quien tuvo más puntos en esa Semifinal; el REVERSO sí
// lista a los dos, que es donde se explica el empate.
function mejorBronce(bronces: CompetidorPodio[]): CompetidorPodio {
    return bronces.reduce((mejor, actual) => ((actual.puntos ?? -1) > (mejor.puntos ?? -1) ? actual : mejor));
}

function formatearPuntos(puntos: number | null): string {
    // null: esa pelea se resolvió sin calificaciones de jueces registradas
    // (respaldo manual) — "S/D", nunca "0 pts" (ver resultados2026.ts:19-23).
    return puntos == null ? "S/D" : `${puntos} pts`;
}

// Código de barras decorativo del encabezado tipo "ticket". Determinístico
// por categoría (hash simple) para que cada tarjeta se vea distinta sin
// depender de Math.random (evita cualquier parpadeo entre renders).
function generarBarras(semilla: string): number[] {
    let hash = 0;
    for (let i = 0; i < semilla.length; i++) {
        hash = (hash * 31 + semilla.charCodeAt(i)) >>> 0;
    }
    const barras: number[] = [];
    for (let i = 0; i < 16; i++) {
        hash = (hash * 1103515245 + 12345) >>> 0;
        barras.push(1 + (hash % 3));
    }
    return barras;
}

function manejarMovimientoHolo(evento: React.MouseEvent<HTMLDivElement>) {
    const nodo = evento.currentTarget;
    const rect = nodo.getBoundingClientRect();
    const x = ((evento.clientX - rect.left) / rect.width) * 100;
    const y = ((evento.clientY - rect.top) / rect.height) * 100;
    nodo.style.setProperty("--hx", `${x}%`);
    nodo.style.setProperty("--hy", `${y}%`);
}

function reiniciarHolo(evento: React.MouseEvent<HTMLDivElement>) {
    evento.currentTarget.style.setProperty("--hx", "50%");
    evento.currentTarget.style.setProperty("--hy", "50%");
}

// Pide a Cloudinary el tamaño justo en vez de servir el original (hasta
// 1600px) y dejar que el navegador lo reescale a un círculo de 64-128px —
// eso es lo que se veía pixelado. q_auto/f_auto además eligen compresión y
// formato (WebP/AVIF) automáticos.
function optimizarFoto(url: string, ladoCss: number): string {
    const lado = ladoCss * 2; // 2x para pantallas retina
    return url.replace("/image/upload/", `/image/upload/c_fill,g_face,w_${lado},h_${lado},q_auto,f_auto/`);
}

function FilaBattle({ titulo, izquierda, derecha }: {
    titulo: string;
    izquierda: CompetidorPodio;
    derecha: CompetidorPodio;
}) {
    return (
        <div className="mt-3 first:mt-0">
            <p className="font-display text-[11px] uppercase tracking-[0.2em] text-boss-gray">{titulo}</p>
            <div className="mt-1 space-y-1">
                {[izquierda, derecha].map((competidor) => (
                    <div key={competidor.competidorId} className="flex items-baseline justify-between gap-3">
                        <span className="truncate font-display text-sm uppercase text-white">
                            {competidor.nombreArtistico}
                        </span>
                        <span className="shrink-0 text-xs text-boss-gray">{formatearPuntos(competidor.puntos)}</span>
                    </div>
                ))}
            </div>
        </div>
    );
}

export default function TarjetaPodio({ podio }: { podio: PodioCategoriaData }) {
    const [volteada, setVolteada] = useState(false);
    const refFrente = useRef<HTMLButtonElement>(null);
    const acento = obtenerAcentoCategoria(podio.categoria);
    const bronce = mejorBronce(podio.bronces);
    const barras = generarBarras(podio.categoria);
    const nombreArchivo = `the-boss-2026-${podio.categoria.toLowerCase().replace(/_/g, "-")}.png`;

    return (
        <div className="shrink-0 snap-start">
            <div className="perspective-[1200px] w-60">
                <div
                    className={`relative aspect-[9/16] transform-3d transition-transform duration-500 ease-out ${
                        volteada ? "rotate-y-180" : ""
                    }`}
                >
                    {/* Frente — tocar la tarjeta voltea al reverso; el reverso se toca de
                        nuevo para volver (ver el div de abajo), sin un botón "Volver" aparte. */}
                    <button
                        type="button"
                        ref={refFrente}
                        onClick={() => setVolteada(true)}
                        aria-expanded={volteada}
                        aria-label={`Ver detalle de la batalla de ${podio.nombre}`}
                        inert={volteada ? true : undefined}
                        className="group tarjeta-podio-cara absolute inset-0 flex w-full flex-col overflow-hidden rounded-sm border border-boss-border bg-boss-panel text-left backface-hidden"
                    >
                        <div className="textura-grano pointer-events-none absolute inset-0" />

                        {/* Encabezado tipo ticket */}
                        <div className="relative px-3 py-2" style={{ background: acento.acento }}>
                            <p className="truncate font-display text-sm uppercase tracking-wide text-boss-black sm:text-base">
                                {podio.nombre}
                            </p>
                            <div className="mt-1 flex h-3 items-stretch gap-[2px]">
                                {barras.map((ancho, i) => (
                                    <span key={i} style={{ width: `${ancho * 2}px` }} className="bg-boss-black/70" />
                                ))}
                            </div>
                        </div>

                        {/* Campeón — ~60% del alto */}
                        <div
                            className="relative flex flex-1 flex-col items-center justify-center gap-2 px-4 py-4"
                            onMouseMove={manejarMovimientoHolo}
                            onMouseLeave={reiniciarHolo}
                        >
                            <div className="brillo-holografico pointer-events-none absolute inset-0" />
                            <img
                                src={optimizarFoto(podio.oro.fotoUrl, 112)}
                                alt={podio.oro.nombreArtistico}
                                crossOrigin="anonymous"
                                className="h-24 w-24 shrink-0 rounded-full border-4 border-white object-cover object-top shadow-[0_0_24px_rgba(255,255,255,0.4)] sm:h-28 sm:w-28"
                            />
                            <p
                                // leading-none recortaba la tilde de nombres con Ñ (ej. "Araña")
                                // porque "truncate" le suma overflow-hidden a este párrafo —
                                // leading-[1.2] deja aire arriba sin perder el tamaño grande.
                                // Sin text-balance: ese utility resetea text-wrap a "wrap" y
                                // reactiva el salto de línea que truncate debía impedir.
                                className={`max-w-full truncate text-center font-display uppercase leading-[1.2] text-white ${
                                    podio.oro.nombreArtistico.length > 10
                                        ? "text-2xl sm:text-3xl"
                                        : "text-3xl sm:text-4xl"
                                }`}
                            >
                                {podio.oro.nombreArtistico}
                            </p>
                            <span
                                style={{ background: acento.acento, boxShadow: `0 0 16px ${acento.acento}` }}
                                className="rounded-full px-3 py-1 font-display text-[10px] uppercase tracking-[0.25em] text-boss-black"
                            >
                                Campeón
                            </span>
                        </div>

                        {/* Base: 2do y 3ro — fotos y nombres grandes, proporcionales al
                            campeón, para que se distingan sin tener que acercarse. */}
                        <div className="relative grid grid-cols-2 divide-x divide-boss-border border-t border-boss-border">
                            {[
                                { competidor: podio.plata, etiqueta: "2do", anillo: "border-slate-300" },
                                { competidor: bronce, etiqueta: "3ro", anillo: "border-orange-700" },
                            ].map(({ competidor, etiqueta, anillo }) => (
                                <div key={competidor.competidorId} className="flex flex-col items-center gap-1.5 px-2 py-4">
                                    <div className="relative">
                                        <img
                                            src={optimizarFoto(competidor.fotoUrl, 80)}
                                            alt={competidor.nombreArtistico}
                                            crossOrigin="anonymous"
                                            className={`h-16 w-16 rounded-full border-2 object-cover object-top sm:h-20 sm:w-20 ${anillo}`}
                                        />
                                        <span className="absolute -bottom-1 -right-1 rounded-full border border-boss-black bg-boss-gray px-1.5 py-0.5 font-display text-[10px] uppercase text-boss-black">
                                            {etiqueta}
                                        </span>
                                    </div>
                                    <p className="max-w-full truncate text-center font-display text-base uppercase text-white sm:text-lg">
                                        {competidor.nombreArtistico}
                                    </p>
                                </div>
                            ))}
                        </div>
                    </button>

                    {/* Reverso: Battle Breakdown. Toda la cara es el toggle de vuelta al
                        frente (sin botón "Volver" aparte) — el botón de descarga es la
                        única zona que no voltea, por eso corta la propagación del click. */}
                    <div
                        role="button"
                        tabIndex={volteada ? 0 : -1}
                        inert={volteada ? undefined : true}
                        onClick={() => setVolteada(false)}
                        onKeyDown={(evento) => {
                            if (evento.key === "Enter" || evento.key === " ") {
                                evento.preventDefault();
                                setVolteada(false);
                            }
                        }}
                        aria-label={`Volver al frente de la tarjeta de ${podio.nombre}`}
                        className="tarjeta-podio-cara absolute inset-0 flex w-full cursor-pointer rotate-y-180 flex-col overflow-hidden rounded-sm border border-boss-border bg-boss-panel p-4 text-left backface-hidden"
                        style={{
                            backgroundImage: `linear-gradient(180deg, ${acento.acentoSuave}, transparent 55%)`,
                        }}
                    >
                        <p className="font-display text-sm uppercase tracking-[0.2em] text-white">Battle Breakdown</p>

                        <div className="mt-4 flex-1 overflow-y-auto">
                            <FilaBattle titulo="Final" izquierda={podio.oro} derecha={podio.plata} />
                            <FilaBattle
                                titulo="Semifinal — 3er lugar"
                                izquierda={podio.bronces[0]}
                                derecha={podio.bronces[1]}
                            />
                        </div>

                        <div className="mt-3" onClick={(evento) => evento.stopPropagation()}>
                            <DescargarTarjeta objetivoRef={refFrente} nombreArchivo={nombreArchivo} />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
