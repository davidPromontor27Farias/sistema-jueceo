"use client";

import { useEffect, useState } from "react";
import { RequireRol } from "../layout";
import { Alert, PageHeader } from "@/components/admin/ui";
import {
    getCategoriasEstado,
    getPantallaEstado,
    patchPantallaEstado,
    type CategoriaEstado,
    type PantallaEstado,
    type VistaPantalla,
} from "@/lib/adminApi";
import { PanelVistaActiva } from "@/components/admin/pantallas/PanelVistaActiva";
import { PanelCategoriaEnfocada } from "@/components/admin/pantallas/PanelCategoriaEnfocada";

export default function AdminPantallasPage() {
    return (
        <RequireRol roles={["SUPER_ADMIN"]}>
            <PantallasContenido />
        </RequireRol>
    );
}

function PantallasContenido() {
    const [estado, setEstado] = useState<PantallaEstado | null>(null);
    const [categorias, setCategorias] = useState<CategoriaEstado[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [guardando, setGuardando] = useState(false);

    useEffect(() => {
        let cancelado = false;
        getPantallaEstado().then((resultado) => {
            if (cancelado) return;
            if (resultado.ok) {
                setEstado(resultado.data.estado);
                setError(null);
            } else {
                setError(resultado.error);
            }
        });
        getCategoriasEstado().then((resultado) => {
            if (!cancelado && resultado.ok) setCategorias(resultado.data.categorias);
        });
        return () => {
            cancelado = true;
        };
    }, []);

    const aplicar = async (cambios: { vista?: VistaPantalla; categoriaEnfocadaId?: string | null }) => {
        if (!estado) return;
        setGuardando(true);
        setError(null);

        const resultado = await patchPantallaEstado({
            vista: cambios.vista ?? estado.vista,
            categoriaEnfocadaId: "categoriaEnfocadaId" in cambios ? cambios.categoriaEnfocadaId : estado.categoriaEnfocadaId,
        });

        setGuardando(false);
        if (!resultado.ok) {
            setError(resultado.error);
            return;
        }
        setEstado(resultado.data.estado);
    };

    if (!estado) {
        return <p className="text-boss-gray">{error ?? "Cargando..."}</p>;
    }

    return (
        <div>
            <PageHeader
                title="Control de pantallas"
                description={
                    <>
                        Lo que elijas aquí se refleja en la pantalla pública (<code>/pantalla</code>) en unos segundos.
                    </>
                }
            />

            {error && <div className="mt-4"><Alert>{error}</Alert></div>}

            <PanelVistaActiva estado={estado} guardando={guardando} onElegir={(vista) => aplicar({ vista })} />

            <PanelCategoriaEnfocada
                estado={estado}
                categorias={categorias}
                guardando={guardando}
                onElegir={(categoriaEnfocadaId) => aplicar({ categoriaEnfocadaId })}
            />
        </div>
    );
}
