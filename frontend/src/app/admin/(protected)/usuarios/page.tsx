"use client";

import { useEffect, useState } from "react";
import { RequireRol } from "../layout";
import { getEscenarios, getEventoActivo, listAdmins, type AdminInfo, type Escenario, type Evento } from "@/lib/adminApi";
import { Alert, PageHeader } from "@/components/admin/ui";
import { FormularioNuevoAdmin } from "@/components/admin/usuarios/FormularioNuevoAdmin";
import { FilaAdmin } from "@/components/admin/usuarios/FilaAdmin";
import { EventoActivoBanner } from "@/components/admin/EventoActivoBanner";

export default function AdminUsuariosPage() {
    return (
        <RequireRol roles={["SUPER_ADMIN"]}>
            <UsuariosContenido />
        </RequireRol>
    );
}

function UsuariosContenido() {
    const [eventoId, setEventoId] = useState<string | null>(null);
    const [eventoActivo, setEventoActivo] = useState<Evento | null>(null);
    const [admins, setAdmins] = useState<AdminInfo[] | null>(null);
    const [escenarios, setEscenarios] = useState<Escenario[]>([]);
    const [error, setError] = useState<string | null>(null);

    const recargar = async () => {
        const resultado = await listAdmins();
        if (resultado.ok) {
            setAdmins(resultado.data.admins);
            setError(null);
        } else {
            setError(resultado.error);
        }
    };

    useEffect(() => {
        let cancelado = false;
        listAdmins().then((resultado) => {
            if (cancelado) return;
            if (resultado.ok) {
                setAdmins(resultado.data.admins);
                setError(null);
            } else {
                setError(resultado.error);
            }
        });
        getEventoActivo().then((resultado) => {
            if (cancelado || !resultado.ok || !resultado.data.evento) return;
            const idEvento = resultado.data.evento.id;
            setEventoId(idEvento);
            setEventoActivo(resultado.data.evento);
            getEscenarios(idEvento).then((r) => {
                if (!cancelado && r.ok) setEscenarios(r.data.escenarios);
            });
        });
        return () => {
            cancelado = true;
        };
    }, []);

    return (
        <div>
            <PageHeader title="Usuarios de staff" description="Crea cuentas para el staff de acceso y de jueceo del evento." />

            {eventoActivo && <div className="mt-4"><EventoActivoBanner evento={eventoActivo} /></div>}

            {error && <div className="mt-4"><Alert>{error}</Alert></div>}

            {eventoId && <FormularioNuevoAdmin escenarios={escenarios} eventoId={eventoId} onCreado={recargar} />}

            <div className="mt-8 space-y-3">
                {admins === null && <p className="text-boss-gray">Cargando...</p>}
                {admins?.map((admin) => (
                    <FilaAdmin key={admin.id} admin={admin} escenarios={escenarios} onCambio={recargar} />
                ))}
            </div>
        </div>
    );
}
