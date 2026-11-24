import type { BadgeTone } from "@/components/admin/ui";
import type { WorkshopComprador } from "@/lib/adminApi";

export const ESTADO_ACCESO_LABEL: Record<WorkshopComprador["estadoAcceso"], string> = {
    NO_USADO: "No ha entrado",
    DENTRO: "Dentro",
    FUERA_TEMPORAL: "Fuera temporal",
    REINGRESO: "Reingresó",
    BLOQUEADO: "Bloqueado",
};

export const ESTADO_ACCESO_TONE: Record<WorkshopComprador["estadoAcceso"], BadgeTone> = {
    NO_USADO: "neutral",
    DENTRO: "green",
    FUERA_TEMPORAL: "neutral",
    REINGRESO: "green",
    BLOQUEADO: "red",
};

export function nombreCompleto(w: WorkshopComprador): string {
    return `${w.nombres} ${w.apellidos}`;
}

// Normaliza para que el filtro no dependa de acentos/mayúsculas ("jose" debe
// encontrar a "José").
const DIACRITICOS = new RegExp("[̀-ͯ]", "g");

export function normalizar(texto: string): string {
    return texto.normalize("NFD").replace(DIACRITICOS, "").toLowerCase();
}
