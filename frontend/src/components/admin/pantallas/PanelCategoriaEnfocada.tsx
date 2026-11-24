import type { CategoriaEstado, PantallaEstado } from "@/lib/adminApi";
import { Card, SectionTitle } from "@/components/admin/ui";

export function PanelCategoriaEnfocada({
    estado,
    categorias,
    guardando,
    onElegir,
}: {
    estado: PantallaEstado;
    categorias: CategoriaEstado[];
    guardando: boolean;
    onElegir: (categoriaEnfocadaId: string | null) => void;
}) {
    return (
        <Card className="mt-6">
            <SectionTitle>Categoría enfocada</SectionTitle>
            <select
                disabled={guardando}
                value={estado.categoriaEnfocadaId ?? ""}
                onChange={(e) => onElegir(e.target.value || null)}
                className="mt-4 w-full max-w-sm rounded-md border border-boss-border bg-boss-black px-3 py-2.5 text-foreground transition-colors focus:border-boss-red focus:outline-none focus:ring-2 focus:ring-boss-red/40"
            >
                <option value="">Ninguna</option>
                {categorias.map((c) => (
                    <option key={c.id} value={c.id}>
                        {c.nombre}
                    </option>
                ))}
            </select>
        </Card>
    );
}
