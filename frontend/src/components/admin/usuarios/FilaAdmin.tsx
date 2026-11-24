"use client";

import { useState } from "react";
import { inputClass } from "@/app/registro/components/Field";
import { deleteAdmin, updateAdmin, type AdminInfo, type Escenario, type RolAdmin } from "@/lib/adminApi";
import { Badge, Button, Card } from "@/components/admin/ui";
import { ROL_LABEL, ROL_TONE, ROLES } from "./constants";

export function FilaAdmin({
    admin,
    escenarios,
    onCambio,
}: {
    admin: AdminInfo;
    escenarios: Escenario[];
    onCambio: () => void;
}) {
    const [mostrarPassword, setMostrarPassword] = useState(false);
    const [nuevaPassword, setNuevaPassword] = useState("");
    const [guardando, setGuardando] = useState(false);
    const [confirmandoEliminar, setConfirmandoEliminar] = useState(false);
    const [eliminando, setEliminando] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const cambiarRol = async (rol: RolAdmin) => {
        setError(null);
        const resultado = await updateAdmin(admin.id, { rol });
        if (!resultado.ok) setError(resultado.error);
        onCambio();
    };

    const cambiarEscenario = async (escenarioId: string) => {
        setError(null);
        const resultado = await updateAdmin(admin.id, { escenarioId: escenarioId || null });
        if (!resultado.ok) setError(resultado.error);
        onCambio();
    };

    const alternarActivo = async () => {
        setError(null);
        const resultado = await updateAdmin(admin.id, { activo: !admin.activo });
        if (!resultado.ok) setError(resultado.error);
        onCambio();
    };

    const guardarPassword = async () => {
        if (nuevaPassword.length < 8) {
            setError("La contraseña debe tener al menos 8 caracteres");
            return;
        }
        setGuardando(true);
        setError(null);
        const resultado = await updateAdmin(admin.id, { password: nuevaPassword });
        setGuardando(false);
        if (!resultado.ok) {
            setError(resultado.error);
            return;
        }
        setNuevaPassword("");
        setMostrarPassword(false);
    };

    const eliminarCuenta = async () => {
        setEliminando(true);
        setError(null);
        const resultado = await deleteAdmin(admin.id);
        setEliminando(false);
        if (!resultado.ok) {
            setError(resultado.error);
            setConfirmandoEliminar(false);
            return;
        }
        onCambio();
    };

    return (
        <Card className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <p className="flex items-center gap-2 font-medium text-white">
                        {admin.nombre}
                        <Badge tone={ROL_TONE[admin.rol]}>{ROL_LABEL[admin.rol]}</Badge>
                        {!admin.activo && <Badge>Desactivado</Badge>}
                    </p>
                    <p className="mt-1 text-sm text-boss-gray">{admin.correo}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <select
                        value={admin.rol}
                        onChange={(e) => cambiarRol(e.target.value as RolAdmin)}
                        className="rounded-md border border-boss-border bg-boss-black px-2 py-1.5 text-sm text-foreground transition-colors focus:border-boss-red focus:outline-none focus:ring-2 focus:ring-boss-red/40"
                    >
                        {ROLES.map((r) => (
                            <option key={r} value={r}>
                                {ROL_LABEL[r]}
                            </option>
                        ))}
                    </select>

                    {admin.rol === "JUEZ" && (
                        <select
                            value={admin.escenarioId ?? ""}
                            onChange={(e) => cambiarEscenario(e.target.value)}
                            className="rounded-md border border-boss-border bg-boss-black px-2 py-1.5 text-sm text-foreground transition-colors focus:border-boss-red focus:outline-none focus:ring-2 focus:ring-boss-red/40"
                        >
                            <option value="">Sin escenario</option>
                            {escenarios.map((esc) => (
                                <option key={esc.id} value={esc.id}>
                                    {esc.nombre}
                                </option>
                            ))}
                        </select>
                    )}

                    <Button onClick={alternarActivo}>{admin.activo ? "Desactivar" : "Reactivar"}</Button>

                    <Button onClick={() => setMostrarPassword((v) => !v)}>Cambiar contraseña</Button>

                    {!confirmandoEliminar ? (
                        <Button variant="danger" onClick={() => setConfirmandoEliminar(true)}>
                            Eliminar
                        </Button>
                    ) : (
                        <div className="flex items-center gap-2">
                            <span className="text-xs text-boss-gray">¿Seguro?</span>
                            <Button
                                variant="primary"
                                className="bg-red-600 hover:bg-red-700"
                                onClick={eliminarCuenta}
                                disabled={eliminando}
                            >
                                {eliminando ? "Eliminando..." : "Sí, eliminar"}
                            </Button>
                            <Button onClick={() => setConfirmandoEliminar(false)}>Cancelar</Button>
                        </div>
                    )}
                </div>
            </div>

            {mostrarPassword && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                    <input
                        type="password"
                        placeholder="Nueva contraseña"
                        value={nuevaPassword}
                        onChange={(e) => setNuevaPassword(e.target.value)}
                        className={`${inputClass} max-w-xs`}
                    />
                    <Button variant="primary" onClick={guardarPassword} disabled={guardando}>
                        Guardar
                    </Button>
                </div>
            )}

            {error && <p className="mt-2 text-xs font-medium text-red-400">{error}</p>}
        </Card>
    );
}
