"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";
import { inputClass, Field } from "@/app/registro/components/Field";
import { subirImagenEventoACloudinary } from "@/lib/cloudinary";
import { updateEvento, type Evento } from "@/lib/adminApi";
import { Button, SectionTitle } from "@/components/admin/ui";

// Título, bullets e imagen del panel de marca que ve el público en
// /registro (ver HeroBody en frontend/src/app/registro/RegistroWizard.tsx).
// Vacío = ese evento usa el texto/imagen por defecto del frontend.
export function PanelContenido({ evento, onCambio }: { evento: Evento; onCambio: () => void }) {
    const [heroTitulo, setHeroTitulo] = useState(evento.heroTitulo ?? "");
    const [heroBulletsTexto, setHeroBulletsTexto] = useState(evento.heroBullets.join("\n"));
    const [heroImagenUrl, setHeroImagenUrl] = useState(evento.heroImagenUrl);
    const [subiendoImagen, setSubiendoImagen] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [guardando, setGuardando] = useState(false);
    const [guardado, setGuardado] = useState(false);

    const onImagenSeleccionada = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const archivo = e.target.files?.[0];
        if (!archivo) return;

        setError(null);
        setSubiendoImagen(true);
        const resultado = await subirImagenEventoACloudinary(archivo);
        setSubiendoImagen(false);

        if (!resultado.ok) {
            setError(resultado.error);
            return;
        }
        setHeroImagenUrl(resultado.url);
    };

    const onSubmit = async (event: FormEvent) => {
        event.preventDefault();
        setError(null);
        setGuardado(false);
        setGuardando(true);

        const resultado = await updateEvento(evento.id, {
            heroTitulo: heroTitulo.trim() || null,
            heroBullets: heroBulletsTexto
                .split("\n")
                .map((linea) => linea.trim())
                .filter((linea) => linea.length > 0),
            heroImagenUrl,
        });
        setGuardando(false);

        if (!resultado.ok) {
            setError(resultado.error);
            return;
        }

        setGuardado(true);
        onCambio();
    };

    return (
        <form onSubmit={onSubmit} className="mt-4 rounded-md border border-boss-border bg-boss-black/40 p-4">
            <SectionTitle>Textos de /registro</SectionTitle>
            <p className="mt-1 text-xs text-boss-gray">
                Lo que ve el público al entrar a <span className="text-white">/registro</span> para este evento. Si
                se deja vacío, se usa el texto e imagen por defecto.
            </p>

            <div className="mt-3 grid gap-4">
                <Field label="Título" hint='Ej. "¡Sé parte del evento que revolucionará el Breaking en México!"'>
                    <input
                        value={heroTitulo}
                        onChange={(e) => setHeroTitulo(e.target.value)}
                        className={inputClass}
                    />
                </Field>
                <Field label="Bullets (uno por línea)" hint='Ej. "8 categorías oficiales"'>
                    <textarea
                        value={heroBulletsTexto}
                        onChange={(e) => setHeroBulletsTexto(e.target.value)}
                        rows={4}
                        className={inputClass}
                    />
                </Field>
                <Field label="Imagen" hint="JPG o PNG, máximo 5MB. Se muestra arriba del título.">
                    <div className="flex items-center gap-3">
                        {heroImagenUrl && (
                            <Image
                                src={heroImagenUrl}
                                alt="Imagen del evento"
                                width={80}
                                height={80}
                                unoptimized
                                className="h-20 w-20 rounded-md border border-boss-border object-contain bg-boss-black"
                            />
                        )}
                        <div className="flex flex-col items-start gap-1.5">
                            <input
                                type="file"
                                accept="image/jpeg,image/png"
                                onChange={onImagenSeleccionada}
                                disabled={subiendoImagen}
                                className={`${inputClass} cursor-pointer file:mr-3 file:rounded file:border-0 file:bg-boss-red file:px-3 file:py-1.5 file:text-white disabled:cursor-not-allowed disabled:opacity-50`}
                            />
                            {subiendoImagen && <span className="text-xs text-boss-gray">Subiendo imagen...</span>}
                            {heroImagenUrl && !subiendoImagen && (
                                <button
                                    type="button"
                                    onClick={() => setHeroImagenUrl(null)}
                                    className="text-xs font-semibold uppercase tracking-wide text-boss-red underline-offset-2 transition-colors hover:underline"
                                >
                                    Quitar y usar la imagen por defecto
                                </button>
                            )}
                        </div>
                    </div>
                </Field>
            </div>

            <div className="mt-4 flex items-center gap-3">
                <Button type="submit" variant="primary" disabled={guardando || subiendoImagen} className="px-4 py-2">
                    {guardando ? "Guardando..." : "Guardar"}
                </Button>
                {guardado && <span className="text-xs font-medium text-boss-green">Guardado</span>}
            </div>
            {error && <p className="mt-2 text-xs font-medium text-red-400">{error}</p>}
        </form>
    );
}
