"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { getHistorialAcceso, type HistorialAccesoItem } from "@/lib/adminApi";
import { Alert, Card, EmptyState, PageHeader } from "@/components/admin/ui";
import { BadgeEstadoAcceso } from "./BadgeEstadoAcceso";

export function AccesosSoloLectura() {
    const [historial, setHistorial] = useState<HistorialAccesoItem[] | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let cancelado = false;
        const poll = () => {
            getHistorialAcceso().then((resp) => {
                if (cancelado) return;
                if (resp.ok) {
                    setHistorial(resp.data.historial);
                    setError(null);
                } else {
                    setError(resp.error);
                }
            });
        };
        poll();
        const id = setInterval(poll, 5000);
        return () => {
            cancelado = true;
            clearInterval(id);
        };
    }, []);

    return (
        <div>
            <PageHeader title="Accesos" description="Personas que ya ingresaron al evento, en tiempo real." />

            {error && <div className="mt-4"><Alert>{error}</Alert></div>}

            <div className="mt-6 grid gap-4 lg:grid-cols-2">
                {historial === null && <p className="text-boss-gray">Cargando...</p>}
                {historial?.length === 0 && <EmptyState>Todavía no ha entrado nadie.</EmptyState>}
                {historial?.map((persona) => (
                    <Card key={persona.id} className="flex items-center gap-4 p-4">
                        {persona.fotoUrl ? (
                            <Image
                                src={persona.fotoUrl}
                                alt={persona.nombreArtistico || persona.nombres}
                                width={96}
                                height={96}
                                unoptimized
                                className="h-24 w-24 shrink-0 rounded-full border-2 border-boss-green object-cover"
                            />
                        ) : (
                            <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full border-2 border-boss-border bg-boss-black text-xs text-boss-gray">
                                Sin foto
                            </div>
                        )}
                        <div className="min-w-0">
                            {persona.nombreArtistico && (
                                <p className="truncate font-display text-2xl uppercase leading-tight text-white">
                                    {persona.nombreArtistico}
                                </p>
                            )}
                            <p className="truncate text-lg font-medium text-white">
                                {persona.nombres} {persona.apellidos}
                            </p>
                            <p className="mt-1 truncate text-base font-semibold uppercase tracking-wide text-boss-red">
                                {persona.categoriaLabel}
                            </p>
                            <div className="mt-1">
                                <BadgeEstadoAcceso estado={persona.estadoAcceso} label={persona.estadoAccesoLabel} />
                            </div>
                            {persona.academiaCrew && (
                                <p className="truncate text-base text-boss-gray">{persona.academiaCrew}</p>
                            )}
                            <p className="mt-1 truncate text-sm text-boss-gray">
                                {persona.paqueteBaseLabel}
                                {persona.paqueteBaseLabel ? " · " : ""}
                                {new Date(persona.qrEscaneadoEn).toLocaleTimeString("es-MX", {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                })}
                            </p>
                        </div>
                    </Card>
                ))}
            </div>
        </div>
    );
}
