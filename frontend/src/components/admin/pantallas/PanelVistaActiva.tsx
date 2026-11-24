import type { PantallaEstado, VistaPantalla } from "@/lib/adminApi";
import { Card, SectionTitle } from "@/components/admin/ui";
import { VISTAS } from "./constants";

export function PanelVistaActiva({
    estado,
    guardando,
    onElegir,
}: {
    estado: PantallaEstado;
    guardando: boolean;
    onElegir: (vista: VistaPantalla) => void;
}) {
    return (
        <Card className="mt-6">
            <SectionTitle>Vista activa</SectionTitle>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {VISTAS.map((vista) => (
                    <button
                        key={vista.valor}
                        type="button"
                        disabled={guardando}
                        onClick={() => onElegir(vista.valor)}
                        className={[
                            "rounded-md border p-4 text-left transition-all duration-150 disabled:opacity-50",
                            estado.vista === vista.valor
                                ? "border-boss-red bg-boss-red/10"
                                : "border-boss-border hover:-translate-y-0.5 hover:border-boss-red",
                        ].join(" ")}
                    >
                        <p className="font-display uppercase tracking-wide text-white">{vista.label}</p>
                        <p className="mt-1 text-xs text-boss-gray">{vista.descripcion}</p>
                    </button>
                ))}
            </div>
        </Card>
    );
}
