import type { PuntajesCalificacion } from "@/lib/adminApi";
import { Card } from "@/components/admin/ui";
import { CRITERIOS_BASE, LABEL_CRITERIO } from "./criterios";
import { EstrellasCalificacion } from "./EstrellasCalificacion";

export function ColumnaCompetidor({
    titulo,
    sufijo,
    puntajes,
    onCambio,
}: {
    titulo: string;
    sufijo: "A" | "B";
    puntajes: PuntajesCalificacion;
    onCambio: (campo: keyof PuntajesCalificacion, valor: number) => void;
}) {
    return (
        <Card className="p-4">
            <p className="mb-3 text-center font-display text-base uppercase text-white">{titulo}</p>
            <div className="space-y-4">
                {CRITERIOS_BASE.map((criterio) => {
                    const campo = `${criterio}${sufijo}` as keyof PuntajesCalificacion;
                    return (
                        <div key={campo} className="flex items-center justify-between gap-3">
                            <span className="text-2xl font-semibold text-boss-gray">{LABEL_CRITERIO[criterio]}</span>
                            <EstrellasCalificacion valor={puntajes[campo]} onCambio={(v) => onCambio(campo, v)} />
                        </div>
                    );
                })}
            </div>
        </Card>
    );
}
