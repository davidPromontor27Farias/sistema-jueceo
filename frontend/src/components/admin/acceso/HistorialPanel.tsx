import Image from "next/image";
import type { HistorialAccesoItem } from "@/lib/adminApi";
import { Card, SectionTitle } from "@/components/admin/ui";
import { BadgeEstadoAcceso } from "./BadgeEstadoAcceso";

export function HistorialPanel({ historial }: { historial: HistorialAccesoItem[] | null }) {
    return (
        <Card className="p-4">
            <SectionTitle>Historial de escaneos</SectionTitle>

            <div className="mt-4 max-h-[70vh] space-y-2 overflow-y-auto">
                {historial === null && <p className="text-sm text-boss-gray">Cargando...</p>}
                {historial?.length === 0 && <p className="text-sm text-boss-gray">Todavía no hay escaneos.</p>}
                {historial?.map((item) => (
                    <div key={item.id} className="flex items-center gap-3 rounded-md border border-boss-border p-2">
                        {item.fotoUrl ? (
                            <Image
                                src={item.fotoUrl}
                                alt={item.nombreArtistico}
                                width={40}
                                height={40}
                                unoptimized
                                className="h-10 w-10 shrink-0 rounded-full border border-boss-border object-cover"
                            />
                        ) : (
                            <div className="h-10 w-10 shrink-0 rounded-full border border-boss-border bg-boss-black" />
                        )}
                        <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-white">
                                {item.nombreArtistico || `${item.nombres} ${item.apellidos}`}
                            </p>
                            <p className="truncate text-xs text-boss-gray">
                                {item.categoriaLabel} ·{" "}
                                {new Date(item.qrEscaneadoEn).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" })}
                            </p>
                            {(item.paqueteBaseLabel || item.academiaCrew) && (
                                <p className="truncate text-xs text-boss-gray">
                                    {[item.paqueteBaseLabel, item.academiaCrew].filter(Boolean).join(" · ")}
                                </p>
                            )}
                        </div>
                        <BadgeEstadoAcceso estado={item.estadoAcceso} label={item.estadoAccesoLabel} />
                    </div>
                ))}
            </div>
        </Card>
    );
}
