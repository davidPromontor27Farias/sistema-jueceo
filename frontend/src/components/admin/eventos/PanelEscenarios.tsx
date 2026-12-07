
"use client";

import { useEffect, useState } from "react";
import { getEscenarios, type Escenario } from "@/lib/adminApi";
import { SectionTitle } from "@/components/admin/ui";
import { FormularioNuevoEscenario } from "@/components/admin/escenarios/FormularioNuevoEscenario";
import { FilaEscenario } from "@/components/admin/escenarios/FilaEscenario";

// Escenarios (tarimas) de ESTE evento, visto desde su propia configuración —
// hasta antes de esto, la única manera de administrarlos era /admin/escenarios,
// que solo resuelve contra el evento ACTIVO (ver getEventoActivo ahí). Eso
// hacía imposible crear los escenarios de un evento en BORRADOR (bloqueado
// por el checklist de completitud, que justo exige escenarios > 0 antes de
// poder activar — nunca se podía llegar a cumplirlo). Este panel usa el
// eventoId que se está configurando, sin importar su estatus.
export function PanelEscenarios({ eventoId }: { eventoId: string }) {
    const [escenarios, setEscenarios] = useState<Escenario[] | null>(null);
    const [error, setError] = useState<string | null>(null);

    const recargar = async () => {
        const resultado = await getEscenarios(eventoId);
        if (resultado.ok) {
            setEscenarios(resultado.data.escenarios);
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
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [eventoId]);

    return (
        <div className="mt-4 rounded-md border border-boss-border bg-boss-black/40 p-4">
            <SectionTitle>Escenarios</SectionTitle>
            <p className="mt-1 text-xs text-boss-gray">
                Tarimas físicas donde corre la Preselección en paralelo. Asigna jueces a cada uno desde{" "}
                <span className="text-white">Usuarios</span>.
            </p>

            {error && <p className="mt-2 text-xs font-medium text-red-400">{error}</p>}
            {escenarios === null && <p className="mt-2 text-sm text-boss-gray">Cargando...</p>}

            <div className="mt-3 space-y-2">
                {escenarios?.map((escenario) => (
                    <FilaEscenario key={escenario.id} escenario={escenario} onCambio={recargar} />
                ))}
            </div>

            <FormularioNuevoEscenario eventoId={eventoId} onCreado={recargar} />
        </div>
    );
}
