"use client";

import { useEffect, useState } from "react";
import { RequireRol } from "../layout";
import { getEscenarios, getEventoActivo, type Escenario, type Evento } from "@/lib/adminApi";
import { Alert, PageHeader } from "@/components/admin/ui";
import { FormularioNuevoEscenario } from "@/components/admin/escenarios/FormularioNuevoEscenario";
import { FilaEscenario } from "@/components/admin/escenarios/FilaEscenario";
import { EventoActivoBanner } from "@/components/admin/EventoActivoBanner";

export default function AdminEscenariosPage() {
    return (
        <RequireRol roles={["SUPER_ADMIN"]}>
            <EscenariosContenido />
        </RequireRol>
    );
}

function EscenariosContenido() {
    const [eventoId, setEventoId] = useState<string | null>(null);
    const [eventoActivo, setEventoActivo] = useState<Evento | null>(null);
    const [escenarios, setEscenarios] = useState<Escenario[] | null>(null);
    const [error, setError] = useState<string | null>(null);

    const recargar = async (idEvento: string) => {
        const resultado = await getEscenarios(idEvento);
        if (resultado.ok) {
            setEscenarios(resultado.data.escenarios);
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
                title="Escenarios"
                description={
                    <>
                        Tarimas físicas donde corre la Preselección en paralelo. Asigna jueces a cada uno desde{" "}
                        <span className="text-white">Usuarios</span>; al iniciar la Preselección de una categoría, los
                        competidores se reparten proporcionalmente entre los escenarios activos que tengan al menos un
                        juez activo asignado.
                    </>
                }
            />

            {eventoActivo && <div className="mt-4"><EventoActivoBanner evento={eventoActivo} /></div>}

            {error && <div className="mt-4"><Alert>{error}</Alert></div>}

            {eventoId && <FormularioNuevoEscenario eventoId={eventoId} onCreado={() => recargar(eventoId)} />}

            <div className="mt-8 space-y-3">
                {escenarios === null && <p className="text-boss-gray">Cargando...</p>}
                {escenarios?.map((escenario) => (
                    <FilaEscenario key={escenario.id} escenario={escenario} onCambio={() => eventoId && recargar(eventoId)} />
                ))}
            </div>
        </div>
    );
}
