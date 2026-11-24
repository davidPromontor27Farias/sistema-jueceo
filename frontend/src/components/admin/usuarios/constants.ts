import type { BadgeTone } from "@/components/admin/ui";
import type { RolAdmin } from "@/lib/adminApi";

export const ROL_LABEL: Record<RolAdmin, string> = {
    SUPER_ADMIN: "Admin total",
    STAFF_ACCESO: "Staff de acceso",
    STAFF_JUECEO: "Staff de jueceo",
    JUEZ: "Juez",
};

export const ROL_TONE: Record<RolAdmin, BadgeTone> = {
    SUPER_ADMIN: "red",
    STAFF_ACCESO: "blue",
    STAFF_JUECEO: "amber",
    JUEZ: "green",
};

// STAFF_JUECEO no se ofrece aquí: el SUPER_ADMIN ya incluye ese acceso, no
// hace falta crear cuentas con ese rol por separado.
export const ROLES: RolAdmin[] = ["SUPER_ADMIN", "STAFF_ACCESO", "JUEZ"];
