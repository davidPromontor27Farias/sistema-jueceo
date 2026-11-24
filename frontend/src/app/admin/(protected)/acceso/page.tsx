"use client";

import { RequireRol } from "../layout";
import { useAdminSession } from "../../AdminSessionContext";
import { AccesosSoloLectura } from "@/components/admin/acceso/AccesosSoloLectura";
import { EscanerContenido } from "@/components/admin/acceso/EscanerContenido";

export default function AdminAccesoPage() {
    return (
        <RequireRol roles={["SUPER_ADMIN", "STAFF_ACCESO"]}>
            <AccesoRouter />
        </RequireRol>
    );
}

// El SUPER_ADMIN administra la plataforma pero no escanea en la entrada — solo
// ve, de solo lectura, quién va accediendo. Escanear (cámara + entrada manual)
// es exclusivo del staff que él mismo designe con el rol STAFF_ACCESO.
function AccesoRouter() {
    const { admin } = useAdminSession();
    if (admin?.rol === "SUPER_ADMIN") {
        return <AccesosSoloLectura />;
    }
    return <EscanerContenido />;
}
