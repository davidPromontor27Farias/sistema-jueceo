"use client";

import { useState } from "react";
import { updateEscenario, type Escenario } from "@/lib/adminApi";
import { Badge, Button, Card } from "@/components/admin/ui";

export function FilaEscenario({ escenario, onCambio }: { escenario: Escenario; onCambio: () => void }) {
    const [error, setError] = useState<string | null>(null);

    const alternarActivo = async () => {
        setError(null);
        const resultado = await updateEscenario(escenario.id, { activo: !escenario.activo });
        if (!resultado.ok) setError(resultado.error);
        onCambio();
    };

    return (
        <Card className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <p className="flex items-center gap-2 font-medium text-white">
                        {escenario.nombre}
                        {!escenario.activo && <Badge>Desactivado</Badge>}
                    </p>
                    <p className="mt-1 text-sm text-boss-gray">Orden: {escenario.orden}</p>
                </div>

                <Button onClick={alternarActivo}>{escenario.activo ? "Desactivar" : "Reactivar"}</Button>
            </div>

            {error && <p className="mt-2 text-xs font-medium text-red-400">{error}</p>}
        </Card>
    );
}
