import type { VistaPantalla } from "@/lib/adminApi";

export const VISTAS: { valor: VistaPantalla; label: string; descripcion: string }[] = [
    { valor: "APAGADA", label: "Apagada", descripcion: "No se proyecta nada en las pantallas." },
    { valor: "BRACKETS", label: "Brackets", descripcion: "Bracket de la categoría enfocada." },
    { valor: "ENFRENTAMIENTOS", label: "Enfrentamientos", descripcion: "Enfrentamiento(s) en curso." },
    { valor: "RESULTADOS", label: "Resultados", descripcion: "Resultados de la categoría enfocada." },
    { valor: "GANADORES", label: "Ganadores", descripcion: "Ganador(es) de la categoría enfocada." },
];
