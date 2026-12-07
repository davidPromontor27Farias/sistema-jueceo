// Script de una sola corrida para la Fase A de QA de "Eventos dinámicos":
// liga las 6 cuentas de staff/jueces de QA (creadas por seedQaFixtures.ts) al
// evento QADIC26 — ver tarea 1.5. El formulario de alta de /admin/usuarios no
// sirve aquí porque esas cuentas YA existen (se crean directo en la base en
// la Fase 0 de QA) y el endpoint de creación responde 409 "Ese correo ya
// tiene una cuenta"; el formulario de edición (FilaAdmin) tampoco expone un
// selector de evento (solo rol/escenario/activo/password) aunque el PATCH
// /api/admins/:id sí acepta eventoId — así que, tal como autoriza la tarea,
// esto se actualiza directo en la base para estas 6 cuentas de QA. NUNCA se
// toca ningún AdminUser real del cliente (el where de abajo solo alcanza a
// correos @local.test).
import "dotenv/config";
import { prisma } from "../lib/prisma";

const CORREOS_QA_STAFF_JUEZ = [
    "qa.staffacceso@local.test",
    "qa.juez1@local.test",
    "qa.juez2@local.test",
    "qa.juez3@local.test",
    "qa.juez4@local.test",
    "qa.juez5@local.test",
];

async function main() {
    const evento = await prisma.evento.findUnique({ where: { slug: "QADIC26" } });
    if (!evento) {
        console.error("No existe ningún evento con slug QADIC26 todavía.");
        process.exit(1);
    }

    const resultado = await prisma.adminUser.updateMany({
        where: { correo: { in: CORREOS_QA_STAFF_JUEZ } },
        data: { eventoId: evento.id },
    });
    console.log(`Listo: ${resultado.count} cuentas QA ligadas al evento ${evento.slug} (${evento.id}).`);
}

main()
    .catch((error) => {
        console.error(error);
        process.exit(1);
    })
    .finally(() => prisma.$disconnect());
