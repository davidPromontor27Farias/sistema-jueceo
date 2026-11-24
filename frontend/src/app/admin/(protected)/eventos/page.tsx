"use client";

import { useEffect, useState } from "react";
import { RequireRol } from "../layout";
import { listEventos, type Evento } from "@/lib/adminApi";
import { Alert, PageHeader } from "@/components/admin/ui";
import { FormularioNuevoEvento } from "@/components/admin/eventos/FormularioNuevoEvento";
import { FilaEvento } from "@/components/admin/eventos/FilaEvento";
import type { PanelEvento } from "@/components/admin/eventos/constants";

export default function AdminEventosPage() {
    return (
        <RequireRol roles={["SUPER_ADMIN"]}>
            <EventosContenido />
        </RequireRol>
    );
}

function EventosContenido() {
    const [eventos, setEventos] = useState<Evento[] | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [expandidoId, setExpandidoId] = useState<string | null>(null);
    const [panelActivo, setPanelActivo] = useState<PanelEvento>("categorias");

    const recargar = async () => {
        const resultado = await listEventos();
        if (resultado.ok) {
            setEventos(resultado.data.eventos);
            setError(null);
        } else {
            setError(resultado.error);
        }
    };

    useEffect(() => {
        // Carga inicial de datos externos (fetch al montar) — el patrón que
        // flagea esta regla, no una derivación de estado que debiera vivir
        // en el render.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        recargar();
    }, []);

    return (
        <div>
            <PageHeader
                title="Eventos"
                description={
                    <>
                        Cada edición de la competencia vive aislada: sus propias categorías, escenarios, registros e
                        historial. Solo puede haber un evento <span className="text-white">Activo</span> a la vez.
                    </>
                }
            />

            {error && <div className="mt-4"><Alert>{error}</Alert></div>}

            <FormularioNuevoEvento onCreado={recargar} />

            <div className="mt-8 space-y-3">
                {eventos === null && <p className="text-boss-gray">Cargando...</p>}
                {eventos?.map((evento) => (
                    <FilaEvento
                        key={evento.id}
                        evento={evento}
                        expandido={expandidoId === evento.id}
                        panelActivo={panelActivo}
                        onSeleccionarPanel={(panel) => {
                            if (expandidoId === evento.id && panelActivo === panel) {
                                setExpandidoId(null);
                            } else {
                                setExpandidoId(evento.id);
                                setPanelActivo(panel);
                            }
                        }}
                        onCambio={recargar}
                    />
                ))}
            </div>
        </div>
    );
}