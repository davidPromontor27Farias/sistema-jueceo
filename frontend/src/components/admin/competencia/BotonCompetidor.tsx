import type { CompetidorResumen } from "@/lib/adminApi";

export function BotonCompetidor({
    competidor,
    esGanador,
    onElegir,
}: {
    competidor: CompetidorResumen;
    esGanador: boolean;
    onElegir: () => void;
}) {
    if (!competidor) {
        return <span className="text-boss-gray">— sin asignar —</span>;
    }

    return (
        <button
            type="button"
            onClick={onElegir}
            className={[
                "rounded-md border px-3 py-1.5 text-sm font-medium transition-all duration-150 active:scale-[0.97]",
                esGanador ? "border-boss-green bg-boss-green/10 text-boss-green" : "border-boss-border text-white hover:border-boss-red",
            ].join(" ")}
        >
            {competidor.nombreArtistico || `${competidor.nombres} ${competidor.apellidos}`}
            {esGanador && " 🏆"}
        </button>
    );
}
