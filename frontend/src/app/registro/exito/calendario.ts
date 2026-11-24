function formatearFechaICS(fecha: Date): string {
    return fecha.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
}

function escaparTextoICS(texto: string): string {
    return texto.replace(/([,;])/g, "\\$1");
}

export type EventoInvitacionCalendario = {
    nombre: string;
    fechaInicio: string;
    fechaFin: string;
    ubicacion: string | null;
};

export function descargarInvitacionCalendario(
    competidorId: string | null,
    evento: EventoInvitacionCalendario,
): void {
    const descripcion = competidorId
        ? `Tu registro fue confirmado. ID de acceso: ${competidorId}. Presenta tu QR en la entrada.`
        : "Tu registro fue confirmado. Presenta tu QR en la entrada.";

    const ics = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//THE BOSS//Registro//ES",
        "BEGIN:VEVENT",
        `UID:${crypto.randomUUID()}@thebossbreaking`,
        `DTSTAMP:${formatearFechaICS(new Date())}`,
        `DTSTART:${formatearFechaICS(new Date(evento.fechaInicio))}`,
        `DTEND:${formatearFechaICS(new Date(evento.fechaFin))}`,
        `SUMMARY:${escaparTextoICS(evento.nombre)}`,
        `DESCRIPTION:${escaparTextoICS(descripcion)}`,
        `LOCATION:${escaparTextoICS(evento.ubicacion ?? "")}`,
        "END:VEVENT",
        "END:VCALENDAR",
    ].join("\r\n");

    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement("a");
    enlace.href = url;
    enlace.download = "the-boss-evento.ics";
    enlace.click();
    URL.revokeObjectURL(url);
}
