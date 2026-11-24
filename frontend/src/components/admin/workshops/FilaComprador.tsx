import { WORKSHOPS_BREAKING, WORKSHOPS_OPEN_STYLE } from "@/config/catalog";
import type { WorkshopComprador } from "@/lib/adminApi";
import { Badge, Card } from "@/components/admin/ui";
import { ESTADO_ACCESO_LABEL, ESTADO_ACCESO_TONE, nombreCompleto } from "./helpers";
import { WorkshopLista } from "./WorkshopLista";

export function FilaComprador({ w }: { w: WorkshopComprador }) {
    return (
        <Card className="p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate font-semibold text-white">{w.nombreArtistico || nombreCompleto(w)}</p>
                        <Badge tone={w.tipo === "COMPETIDOR" ? "red" : "blue"}>
                            {w.tipo === "COMPETIDOR" ? w.categoriaLabel : "Público general"}
                        </Badge>
                        {w.competidorId && <span className="shrink-0 text-xs text-boss-gray">{w.competidorId}</span>}
                    </div>
                    {w.nombreArtistico && <p className="truncate text-sm text-boss-gray">{nombreCompleto(w)}</p>}
                    <p className="mt-1 text-xs text-boss-gray">
                        {w.telefono} · {w.correo}
                    </p>
                </div>

                <div className="shrink-0 self-start">
                    <Badge tone={ESTADO_ACCESO_TONE[w.estadoAcceso]}>{ESTADO_ACCESO_LABEL[w.estadoAcceso]}</Badge>
                </div>
            </div>

            {(w.workshopsSeleccionados.length > 0 || w.workshopsOpenStyleSeleccionados.length > 0) && (
                <div className="mt-3 space-y-1.5 border-t border-boss-border pt-3">
                    {w.workshopsSeleccionados.length > 0 && (
                        <WorkshopLista etiqueta="Breaking" numeros={w.workshopsSeleccionados} catalogo={WORKSHOPS_BREAKING} />
                    )}
                    {w.workshopsOpenStyleSeleccionados.length > 0 && (
                        <WorkshopLista
                            etiqueta="Open Style"
                            numeros={w.workshopsOpenStyleSeleccionados}
                            catalogo={WORKSHOPS_OPEN_STYLE}
                        />
                    )}
                </div>
            )}
        </Card>
    );
}
