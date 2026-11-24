"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { CatalogoEventoActivo } from "@/lib/api";

const CatalogoEventoContext = createContext<CatalogoEventoActivo | null>(null);

export function CatalogoEventoProvider({
    catalogo,
    children,
}: {
    catalogo: CatalogoEventoActivo;
    children: ReactNode;
}) {
    return <CatalogoEventoContext.Provider value={catalogo}>{children}</CatalogoEventoContext.Provider>;
}

export function useCatalogoEvento(): CatalogoEventoActivo {
    const catalogo = useContext(CatalogoEventoContext);
    if (!catalogo) {
        throw new Error("useCatalogoEvento debe usarse dentro de <CatalogoEventoProvider>");
    }
    return catalogo;
}
