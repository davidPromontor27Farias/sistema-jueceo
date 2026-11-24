// Los 5 criterios del reglamento (Artículo 35), 20% cada uno, escala 1-5.
export const CRITERIOS_BASE = ["tecnica", "ejecucion", "vocabulario", "musicalidad", "originalidad"] as const;

export const LABEL_CRITERIO: Record<(typeof CRITERIOS_BASE)[number], string> = {
    tecnica: "Técnica",
    ejecucion: "Ejecución",
    vocabulario: "Vocabulario",
    musicalidad: "Musicalidad",
    originalidad: "Originalidad",
};
