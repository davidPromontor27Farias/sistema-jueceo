"use client";

import { useEffect, useState } from "react";
import { RequireRol } from "../layout";
import { getAnticipos, getEventoActivo, type Anticipo, type Evento } from "@/lib/adminApi";
import { Alert, EmptyState, PageHeader } from "@/components/admin/ui";
import { FilaAnticipo } from "@/components/admin/anticipos/FilaAnticipo";
import { EventoActivoBanner } from "@/components/admin/EventoActivoBanner";

export default function AdminAnticiposPage() {
    return (
        <RequireRol roles={["SUPER_ADMIN"]}>
            <AnticiposContenido />
        </RequireRol>
    );
}

function AnticiposContenido() {
    const [eventoId, setEventoId] = useState<string | null>(null);
    const [eventoActivo, setEventoActivo] = useState<Evento | null>(null);
    const [anticipos, setAnticipos] = useState<Anticipo[] | null>(null);
    const [error, setError] = useState<string | null>(null);

    const recargar = async (idEvento: string) => {
        const resultado = await getAnticipos(idEvento);
        if (resultado.ok) {
            setAnticipos(resultado.data.anticipos);
            setError(null);
        } else {
            setError(resultado.error);
        }
    };

    useEffect(() => {
        let cancelado = false;
        getEventoActivo().then((resultado) => {
            if (cancelado) return;
            if (!resultado.ok || !resultado.data.evento) {
                setError("No hay ningún evento activo ahora mismo.");
                return;
            }
            setEventoId(resultado.data.evento.id);
            setEventoActivo(resultado.data.evento);
            recargar(resultado.data.evento.id);
        });
        return () => {
            cancelado = true;
        };
    }, []);

    return (
        <div>
            <PageHeader
                title="Anticipos"
                description="Seguimiento de competidores que pagaron su acceso en 3 cuotas: genera un nuevo link de pago para una cuota pendiente o márcala como pagada manualmente."
            />

            {eventoActivo && <div className="mt-4"><EventoActivoBanner evento={eventoActivo} /></div>}

            {error && <div className="mt-4"><Alert>{error}</Alert></div>}

            <div className="mt-8 space-y-3">
                {anticipos === null && !error && <p className="text-boss-gray">Cargando...</p>}
                {anticipos?.length === 0 && <EmptyState>Todavía no hay ningún registro con anticipo en este evento.</EmptyState>}
                {anticipos?.map((anticipo) => (
                    <FilaAnticipo
                        key={anticipo.registrationId}
                        anticipo={anticipo}
                        onCambio={() => eventoId && recargar(eventoId)}
                    />
                ))}
            </div>
        </div>
    );
}
