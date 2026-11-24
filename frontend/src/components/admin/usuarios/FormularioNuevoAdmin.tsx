"use client";

import { useState, type FormEvent } from "react";
import { inputClass, Field } from "@/app/registro/components/Field";
import { createAdmin, type Escenario, type RolAdmin } from "@/lib/adminApi";
import { Alert, Button, Card, SectionTitle } from "@/components/admin/ui";
import { ROL_LABEL, ROLES } from "./constants";

export function FormularioNuevoAdmin({
    escenarios,
    eventoId,
    onCreado,
}: {
    escenarios: Escenario[];
    eventoId: string;
    onCreado: () => void;
}) {
    const [nombre, setNombre] = useState("");
    const [correo, setCorreo] = useState("");
    const [password, setPassword] = useState("");
    const [rol, setRol] = useState<RolAdmin>("STAFF_ACCESO");
    const [escenarioId, setEscenarioId] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [enviando, setEnviando] = useState(false);

    const onSubmit = async (event: FormEvent) => {
        event.preventDefault();
        setError(null);
        setEnviando(true);

        const resultado = await createAdmin({
            nombre,
            correo,
            password,
            rol,
            escenarioId: rol === "JUEZ" && escenarioId ? escenarioId : null,
            eventoId: rol === "SUPER_ADMIN" ? null : eventoId,
        });
        setEnviando(false);

        if (!resultado.ok) {
            setError(resultado.error);
            return;
        }

        setNombre("");
        setCorreo("");
        setPassword("");
        setRol("STAFF_ACCESO");
        setEscenarioId("");
        onCreado();
    };

    return (
        <form onSubmit={onSubmit} className="mt-6">
            <Card className="grid gap-4 sm:grid-cols-2">
                <SectionTitle className="sm:col-span-2">Nueva cuenta</SectionTitle>

                {error && (
                    <div className="sm:col-span-2">
                        <Alert>{error}</Alert>
                    </div>
                )}

                <Field label="Nombre">
                    <input required value={nombre} onChange={(e) => setNombre(e.target.value)} className={inputClass} />
                </Field>
                <Field label="Correo">
                    <input
                        type="email"
                        required
                        value={correo}
                        onChange={(e) => setCorreo(e.target.value)}
                        className={inputClass}
                    />
                </Field>
                <Field label="Contraseña" hint="Al menos 8 caracteres">
                    <input
                        type="password"
                        required
                        minLength={8}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className={inputClass}
                    />
                </Field>
                <Field label="Rol">
                    <select value={rol} onChange={(e) => setRol(e.target.value as RolAdmin)} className={inputClass}>
                        {ROLES.map((r) => (
                            <option key={r} value={r}>
                                {ROL_LABEL[r]}
                            </option>
                        ))}
                    </select>
                </Field>
                {rol === "JUEZ" && (
                    <Field label="Escenario" hint="En qué tarima calificará durante la Preselección">
                        <select value={escenarioId} onChange={(e) => setEscenarioId(e.target.value)} className={inputClass}>
                            <option value="">Sin asignar</option>
                            {escenarios.map((esc) => (
                                <option key={esc.id} value={esc.id}>
                                    {esc.nombre}
                                </option>
                            ))}
                        </select>
                    </Field>
                )}

                <Button type="submit" variant="primary" disabled={enviando} className="py-2.5 text-sm sm:col-span-2">
                    {enviando ? "Creando..." : "Crear cuenta"}
                </Button>
            </Card>
        </form>
    );
}
