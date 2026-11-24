"use client";

import { useEffect, useState } from "react";
import { RequireRol } from "../layout";
import { useAdminSession } from "../../AdminSessionContext";
import {
    getBatallasEnCurso,
    getCategoriasEstado,
    type CategoriaEstado,
    type EnfrentamientoEnCurso,
} from "@/lib/adminApi";
import { Alert, Card, PageHeader } from "@/components/admin/ui";
import { PreseleccionCategoria } from "@/components/admin/jueceo/PreseleccionCategoria";
import { FormularioCalificacion } from "@/components/admin/jueceo/FormularioCalificacion";

export default function AdminJueceoPage() {
    return (
        <RequireRol roles={["JUEZ"]}>
            <JueceoContenido />
        </RequireRol>
    );
}

function JueceoContenido() {
    const { admin } = useAdminSession();
    const [batallas, setBatallas] = useState<EnfrentamientoEnCurso[] | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [categorias, setCategorias] = useState<CategoriaEstado[]>([]);

    const cargar = () => {
        getBatallasEnCurso().then((resp) => {
            if (resp.ok) {
                setBatallas(resp.data.enfrentamientos);
                setError(null);
            } else {
                setError(resp.error);
            }
        });
    };

    useEffect(() => {
        cargar();
        const id = setInterval(cargar, 3000);
        return () => clearInterval(id);
    }, []);

    // Categorías que están en fase de Preselección ahora mismo: se muestran
    // arriba de las batallas 1v1, cada una con su propia cola de participantes
    // pendientes de puntuar (ver PreseleccionCategoria).
    useEffect(() => {
        let cancelado = false;
        const poll = async () => {
            const resp = await getCategoriasEstado();
            if (cancelado || !resp.ok) return;
            setCategorias(resp.data.categorias);
        };
        poll();
        const id = setInterval(poll, 5000);
        return () => {
            cancelado = true;
            clearInterval(id);
        };
    }, []);

    const pendientes = (batallas ?? []).filter((b) => !b.yaCalifique && b.competidorA && b.competidorB);
    const esperando = (batallas ?? []).filter((b) => b.yaCalifique);
    const categoriasPreseleccion = categorias.filter(
        (c) => c.estatus === "PRESELECCION" || c.estatus === "REPECHAJE_DESEMPATE",
    );
    const nombrePorCategoriaId = new Map(categorias.map((c) => [c.id, c.nombre]));

    return (
        <div>
            <PageHeader title="Jueceo" description="Califica la batalla activa según los criterios del reglamento." />

            {categoriasPreseleccion.length > 0 && !admin?.escenarioId && (
                <div className="mt-6 rounded-lg border border-yellow-500/40 bg-yellow-950/20 p-5">
                    <p className="text-yellow-300">
                        Tu cuenta no tiene un escenario asignado — contacta al administrador para que te asigne uno
                        en <span className="text-white">Usuarios</span> antes de poder calificar la preselección.
                    </p>
                </div>
            )}

            {admin?.escenarioId &&
                categoriasPreseleccion.map((c) => (
                    <PreseleccionCategoria
                        key={c.id}
                        categoriaId={c.id}
                        categoriaNombre={c.nombre}
                        escenarioId={admin.escenarioId!}
                    />
                ))}

            {error && <div className="mt-4"><Alert>{error}</Alert></div>}

            {batallas === null && <p className="mt-6 text-boss-gray">Cargando...</p>}

            {batallas !== null && pendientes.length === 0 && esperando.length === 0 && (
                <p className="mt-6 text-boss-gray">Esperando la siguiente batalla...</p>
            )}

            {esperando.map((b) => (
                <Card key={b.id} className="mt-6">
                    <p className="font-display text-lg uppercase tracking-wide text-white">
                        {nombrePorCategoriaId.get(b.categoriaId) ?? "—"} — {b.ronda}
                    </p>
                    <p className="mt-2 text-boss-gray">
                        Ya calificaste esta batalla. Esperando a los demás jueces ({b.calificacionesRecibidas} de{" "}
                        {b.juecesActivos}).
                    </p>
                </Card>
            ))}

            {pendientes.map((b) => (
                // La key incluye numeroDesempate para que el formulario
                // remonte limpio (estrellas en cero) cuando arranca la
                // ronda de desempate, en vez de seguir mostrando la
                // pantalla de "ya enviado" de la ronda anterior.
                <FormularioCalificacion
                    key={`${b.id}-${b.numeroDesempate}`}
                    enfrentamiento={b}
                    categoriaNombre={nombrePorCategoriaId.get(b.categoriaId) ?? "—"}
                    onCalificado={cargar}
                />
            ))}
        </div>
    );
}