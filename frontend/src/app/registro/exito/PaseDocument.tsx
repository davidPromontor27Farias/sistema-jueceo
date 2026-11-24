import { Document, Page, View, Text, Image, StyleSheet, Svg, Path, G } from "@react-pdf/renderer";

// Usa las fuentes base14 estándar de PDF (Helvetica / Helvetica-Bold), ya
// incluidas en @react-pdf/renderer sin necesidad de registrar archivos .ttf.
const ROJO = "#e2091a";
const NEGRO = "#0a0a0a";
const PANEL = "#151515";
const BORDE = "#2c2c2c";
const VERDE = "#4ee44e";
const GRIS = "#9a9a9a";

const styles = StyleSheet.create({
    page: {
        backgroundColor: NEGRO,
        color: "#f5f5f5",
        padding: 24,
        fontFamily: "Helvetica",
    },
    marca: {
        alignItems: "center",
        marginBottom: 12,
    },
    marcaLogo: {
        width: 120,
        height: 80,
        objectFit: "contain",
    },
    tarjeta: {
        borderWidth: 1,
        borderColor: BORDE,
        borderRadius: 12,
        backgroundColor: PANEL,
        padding: 16,
    },
    encabezadoTarjeta: {
        fontFamily: "Helvetica-Bold",
        textAlign: "center",
        fontSize: 11,
        letterSpacing: 1.2,
        borderBottomWidth: 1,
        borderBottomColor: BORDE,
        paddingBottom: 8,
        marginBottom: 10,
    },
    fila: {
        flexDirection: "row",
        justifyContent: "space-between",
    },
    columnaIzq: {
        width: "55%",
    },
    columnaDer: {
        width: "40%",
        alignItems: "center",
    },
    etiqueta: {
        fontSize: 7,
        color: ROJO,
        letterSpacing: 1.5,
        marginTop: 6,
    },
    valor: {
        fontFamily: "Helvetica-Bold",
        fontSize: 14,
        marginTop: 2,
        letterSpacing: 0.5,
    },
    valorVerde: {
        fontFamily: "Helvetica-Bold",
        fontSize: 13,
        marginTop: 2,
        color: VERDE,
        letterSpacing: 0.5,
    },
    foto: {
        width: 56,
        height: 72,
        borderRadius: 6,
        objectFit: "cover",
        borderWidth: 1,
        borderColor: BORDE,
    },
    qrCaja: {
        backgroundColor: "#ffffff",
        padding: 6,
        borderRadius: 8,
    },
    qr: {
        width: 105,
        height: 105,
    },
    qrCaption: {
        fontSize: 7,
        color: GRIS,
        textAlign: "center",
        marginTop: 6,
        lineHeight: 1.3,
    },
    qrCaptionRojo: {
        fontFamily: "Helvetica-Bold",
        fontSize: 7,
        color: ROJO,
        textAlign: "center",
        marginTop: 2,
    },
    piePunteado: {
        borderTopWidth: 1,
        borderTopColor: BORDE,
        borderStyle: "dashed",
        marginTop: 10,
        paddingTop: 6,
        flexDirection: "row",
        justifyContent: "space-between",
    },
    piePunteadoTexto: {
        fontSize: 9,
        color: GRIS,
        letterSpacing: 1,
    },
    banner: {
        backgroundColor: ROJO,
        marginTop: 10,
        marginHorizontal: -16,
        marginBottom: -16,
        paddingVertical: 6,
        paddingHorizontal: 10,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
    },
    bannerTexto: {
        fontFamily: "Helvetica-Bold",
        fontSize: 10,
        letterSpacing: 2,
        color: "#ffffff",
        marginHorizontal: 16,
    },
    bannerGarra: {
        width: 22,
        height: 14,
    },
    avisoFinal: {
        fontSize: 8,
        color: GRIS,
        textAlign: "center",
        marginTop: 10,
    },
});

// @react-pdf/types declara transform como string, pero @react-pdf/render en
// tiempo de ejecución solo acepta un arreglo de operaciones { operation, value }
// (ver applyTransformations en @react-pdf/render/lib/index.js); un string
// como "translate(...) rotate(...)" truena con "operations.forEach is not a
// function". Se castea para evitar el tipo incorrecto del paquete.
const ROTACION_GARRA = [{ operation: "rotate", value: [-8, 20, 12] }] as unknown as string;
const VOLTEO_GARRA = [
    { operation: "translate", value: [40, 0] },
    { operation: "scale", value: [-1, 1] },
    { operation: "rotate", value: [-8, 20, 12] },
] as unknown as string;

function GarraTigre({ style, volteada }: { style: { width: number; height: number }; volteada?: boolean }) {
    return (
        <Svg viewBox="0 0 40 24" style={style}>
            <G transform={volteada ? VOLTEO_GARRA : ROTACION_GARRA}>
                <Path d="M0 2 C10 -0.5 30 -0.5 40 2 C30 4.5 10 4.5 0 2 Z" fill="#ffffff" fillOpacity={0.6} />
                <Path d="M0 12 C10 9 30 9 40 12 C30 15 10 15 0 12 Z" fill="#ffffff" />
                <Path d="M0 22 C10 19.5 30 19.5 40 22 C30 24.5 10 24.5 0 22 Z" fill="#ffffff" fillOpacity={0.6} />
            </G>
        </Svg>
    );
}

export interface PasePdfDatos {
    esPublico: boolean;
    nombreArtistico: string;
    categoriaLabel: string;
    competidorId: string | null;
    qrDataUrl: string;
    fotoUrl: string | null;
    // Etiqueta de fecha(s) ya formateada (ej. "20 MAR" o "20 MAR Y 21 MAR") y
    // ubicación del evento real — las resuelve PaseConfirmado.tsx, que es
    // quien tiene los datos del evento (con respaldo a catalog.ts si faltan).
    fechaLabel: string;
    ubicacion: string;
    // En el navegador "/the-boss-logo.png" se resuelve contra el sitio; para
    // generar PDFs fuera del navegador (ver scripts/) se pasa el Buffer del
    // archivo ya leído (evita que react-pdf intente resolverlo como URL).
    logoSrc?: string | Buffer;
}

export function PaseDocument({
    esPublico,
    nombreArtistico,
    categoriaLabel,
    competidorId,
    qrDataUrl,
    fotoUrl,
    fechaLabel,
    ubicacion,
    logoSrc = "/the-boss-logo.png",
}: PasePdfDatos) {
    return (
        <Document>
            <Page size="A5" style={styles.page} wrap={false}>
                <View style={styles.marca}>
                    <Image src={logoSrc} style={styles.marcaLogo} />
                </View>

                <View style={styles.tarjeta}>
                    <Text style={styles.encabezadoTarjeta}>
                        {esPublico ? "PASE OFICIAL DE PÚBLICO EN GENERAL" : "PASE OFICIAL DE COMPETIDOR"}
                    </Text>

                    <View style={styles.fila}>
                        <View style={styles.columnaIzq}>
                            {fotoUrl && <Image src={fotoUrl} style={styles.foto} />}
                            <Text style={styles.etiqueta}>{esPublico ? "PÚBLICO GENERAL" : "COMPETIDOR"}</Text>
                            <Text style={styles.valor}>{nombreArtistico}</Text>
                            <Text style={styles.etiqueta}>CATEGORÍA</Text>
                            <Text style={styles.valor}>{categoriaLabel}</Text>
                            {competidorId && (
                                <>
                                    <Text style={styles.etiqueta}>{esPublico ? "ID DE ACCESO" : "COMPETIDOR ID"}</Text>
                                    <Text style={styles.valorVerde}>{competidorId}</Text>
                                </>
                            )}
                        </View>
                        <View style={styles.columnaDer}>
                            <View style={styles.qrCaja}>
                                <Image src={qrDataUrl} style={styles.qr} />
                            </View>
                            <Text style={styles.qrCaption}>
                                Presenta este código en la entrada.{"\n"}No compartas este QR.
                            </Text>
                            <Text style={styles.qrCaptionRojo}>ES ÚNICO E INTRANSFERIBLE</Text>
                        </View>
                    </View>

                    <View style={styles.piePunteado}>
                        <Text style={styles.piePunteadoTexto}>{fechaLabel}</Text>
                        <Text style={styles.piePunteadoTexto}>{ubicacion}</Text>
                    </View>

                    <View style={styles.banner}>
                        <GarraTigre style={styles.bannerGarra} />
                        <Text style={styles.bannerTexto}>¿QUIÉN SERÁ THE BOSS?</Text>
                        <GarraTigre style={styles.bannerGarra} volteada />
                    </View>
                </View>

                <Text style={styles.avisoFinal}>#WhoWillBeTheBoss · thebossbreaking.com</Text>
            </Page>
        </Document>
    );
}
