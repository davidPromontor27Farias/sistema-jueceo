// Color de acento por categoría para la tarjeta de podio (home). Es una
// decisión de PRESENTACIÓN, no un dato histórico — por eso vive aparte de
// resultados2026.ts (ese archivo está verificado a mano contra producción y
// no debe cargar nada que no sea el resultado en sí). Valores hex crudos
// (no tokens boss-*) porque son colores por categoría, no del sistema.
export interface AcentoCategoria {
    // Color sólido: encabezado tipo "ticket", badges, brillo del campeón.
    acento: string;
    // Mismo tono muy atenuado, para el fondo del reverso (Battle Breakdown).
    acentoSuave: string;
}

const ACENTOS: Record<string, AcentoCategoria> = {
    KIDS_AMATEUR: { acento: "#22d3ee", acentoSuave: "rgba(34, 211, 238, 0.12)" }, // cian
    KIDS_BOYS: { acento: "#4ee44e", acentoSuave: "rgba(78, 228, 78, 0.12)" }, // verde ácido
    KIDS_GIRL: { acento: "#f472b6", acentoSuave: "rgba(244, 114, 182, 0.12)" }, // rosa
    JUVENIL_BOYS: { acento: "#fb923c", acentoSuave: "rgba(251, 146, 60, 0.12)" }, // naranja neón
    JUVENIL_GIRL: { acento: "#a78bfa", acentoSuave: "rgba(167, 139, 250, 0.12)" }, // morado eléctrico
    BGIRLS: { acento: "#e879f9", acentoSuave: "rgba(232, 121, 249, 0.12)" }, // magenta
    BBOYS: { acento: "#facc15", acentoSuave: "rgba(250, 204, 21, 0.12)" }, // amarillo
    OPEN_STYLE_1V1: { acento: "#1f6fff", acentoSuave: "rgba(31, 111, 255, 0.12)" }, // azul del sistema
};

// Fallback al rojo del sistema si llega una categoría sin acento asignado
// (ej. una categoría nueva de una edición futura que todavía no se cataloga
// aquí) — nunca debe romper el render.
const ACENTO_POR_DEFECTO: AcentoCategoria = {
    acento: "#e2091a",
    acentoSuave: "rgba(226, 9, 26, 0.12)",
};

export function obtenerAcentoCategoria(categoria: string): AcentoCategoria {
    return ACENTOS[categoria] ?? ACENTO_POR_DEFECTO;
}
