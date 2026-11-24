// Script de una sola corrida: siembra en AcademiaConocida (global, no por
// evento — ver nota en schema.prisma) las academias/crews que hoy viven
// hardcodeadas en frontend/src/config/catalog.ts (ACADEMIAS_CONOCIDAS), para
// que a partir de ahora sean editables desde /admin/academias en vez de
// requerir un cambio de código. Idempotente (upsert por nombre).
//
// Uso: npx ts-node src/scripts/backfillAcademias.ts
import "dotenv/config";
import { prisma } from "../lib/prisma";

const ACADEMIAS = [
    "Axolobreak",
    "BDM",
    "Cerro del Poder",
    "DLC Crew",
    "Free Step Rockers",
    "Fuckin Flavor",
    "Gravedad Zero",
    "Grizzlee",
    "Hoolokunz",
    "Indígenas Rocker",
    "Kadetes del Toke",
    "La Vieja Nueva",
    "Loyalty Crew",
    "Mejor Baila",
    "Mexas",
    "Nunca muere",
    "Other Side",
    "Papyrikis",
    "Raro Villano",
    "Revolución Urbana",
    "Spin Máster",
    "Twisted Flavor",
    "Unik Breakers",
    "Xhotaz Killa",
];

async function main() {
    for (const nombre of ACADEMIAS) {
        await prisma.academiaConocida.upsert({
            where: { nombre },
            create: { nombre },
            update: {},
        });
    }
    console.log(`Listo: ${ACADEMIAS.length} academias sembradas/confirmadas.`);
}

main()
    .catch((error) => {
        console.error(error);
        process.exit(1);
    })
    .finally(() => prisma.$disconnect());
