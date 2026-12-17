// Resultados HISTÓRICOS y CONGELADOS de "The Boss Breaking 2026" (31 de
// octubre - 1 de noviembre, 2026). Verificados a mano contra la base de
// producción de Railway (proyecto "formulalrio-sistema-jueceo", servicio
// Postgres) el 2026-12-15.
//
// No se expone esto vía API porque esa base sigue en el schema VIEJO
// (pre "Eventos dinámicos": categoría como enum fijo, sin tabla `eventos`)
// y la edición ya terminó — no hay nada que vaya a cambiar. Podio derivado
// del bracket de cada categoría: oro = ganador de la Final, plata = perdedor
// de la Final, bronce = AMBOS perdedores de Semifinal (empate de tercer
// lugar, no hay pelea por el bronce). `puntos` es la suma de los 5 criterios
// del reglamento (Técnica + Ejecución + Vocabulario + Musicalidad +
// Originalidad) de todos los jueces en la pelea que definió ese lugar
// (la Final para oro/plata, la Semifinal perdida para cada bronce).
export interface CompetidorPodio {
    nombreArtistico: string;
    competidorId: string;
    fotoUrl: string;
    // null: esa pelea de Semifinal se resolvió sin calificaciones de jueces
    // registradas en la base (respaldo manual) — no hay puntaje real que
    // mostrar, a diferencia de 0, que implicaría que los jueces sí
    // calificaron y dieron cero.
    puntos: number | null;
}

export interface PodioCategoria {
    categoria: string;
    nombre: string;
    oro: CompetidorPodio;
    plata: CompetidorPodio;
    bronces: CompetidorPodio[];
}

export const FECHA_EDICION_2026 = "31 de octubre - 1 de noviembre, 2026";

export const PODIOS_2026: PodioCategoria[] = [
    {
        categoria: "KIDS_AMATEUR",
        nombre: "Kids Amateur",
        oro: {
            nombreArtistico: "ARAÑA",
            competidorId: "THB-076",
            fotoUrl: "https://res.cloudinary.com/jomubz3a/image/upload/v1793155373/Damian_Yair_tq2jxj.jpg",
            puntos: 66,
        },
        plata: {
            nombreArtistico: "JACKY",
            competidorId: "THB-077",
            fotoUrl: "https://res.cloudinary.com/jomubz3a/image/upload/v1793155935/Candy_Maya_kbi3kf.png",
            puntos: 41,
        },
        bronces: [
            {
                nombreArtistico: "DWIGHT",
                competidorId: "THB-032",
                fotoUrl:
                    "https://res.cloudinary.com/jomubz3a/image/upload/v1792858228/Centered_child_portrait_with_charcoal_background_kmq8kg.png",
                puntos: 16,
            },
            {
                nombreArtistico: "HAL",
                competidorId: "THB-094",
                fotoUrl:
                    "https://res.cloudinary.com/jomubz3a/image/upload/v1793430587/WhatsApp_Image_2026-10-30_at_8.17.46_PM_w5jgd2.jpg",
                puntos: 36,
            },
        ],
    },
    {
        categoria: "KIDS_BOYS",
        nombre: "Kids B-Boys",
        oro: {
            nombreArtistico: "CHINO",
            competidorId: "THB-102",
            fotoUrl: "https://res.cloudinary.com/jomubz3a/image/upload/v1785215237/2601_Foto_Chino_xghkya.jpg",
            puntos: 68,
        },
        plata: {
            nombreArtistico: "Bboyyael",
            competidorId: "THB-052",
            fotoUrl:
                "https://res.cloudinary.com/jomubz3a/image/upload/v1793070872/7edc232b-1ef6-47bb-9cda-57f860b77344_rr2dgm.jpg",
            puntos: 49,
        },
        bronces: [
            {
                nombreArtistico: "Li",
                competidorId: "THB-014",
                fotoUrl: "https://res.cloudinary.com/jomubz3a/image/upload/v1790200015/87097_rlcxmd.jpg",
                puntos: 31,
            },
            {
                nombreArtistico: "Elmo",
                competidorId: "THB-058",
                fotoUrl:
                    "https://res.cloudinary.com/jomubz3a/image/upload/v1793074258/45B0CD8A-84EE-469E-80EB-2F1B35D3E96E_fhezd9.png",
                puntos: 46,
            },
        ],
    },
    {
        categoria: "KIDS_GIRL",
        nombre: "Kids B-Girls",
        oro: {
            nombreArtistico: "LIBOM",
            competidorId: "THB-022",
            fotoUrl: "https://res.cloudinary.com/jomubz3a/image/upload/v1791933269/IMG_6949_txqdlu.jpg",
            puntos: 72,
        },
        plata: {
            nombreArtistico: "CAMI FLOW",
            competidorId: "THB-003",
            fotoUrl: "https://res.cloudinary.com/jomubz3a/image/upload/v1785540444/Camiflow_polzya.png",
            puntos: 64,
        },
        bronces: [
            {
                nombreArtistico: "VALENTINA",
                competidorId: "THB-080",
                fotoUrl: "https://res.cloudinary.com/jomubz3a/image/upload/v1793157097/Valentina_Juarez_vencfh.png",
                puntos: 46,
            },
            {
                nombreArtistico: "YAM",
                competidorId: "THB-006",
                fotoUrl:
                    "https://res.cloudinary.com/jomubz3a/image/upload/v1786380496/foto-the-boss-reencuadrada_wsrchp.jpg",
                puntos: 44,
            },
        ],
    },
    {
        categoria: "JUVENIL_BOYS",
        nombre: "Juvenil B-Boys",
        oro: {
            nombreArtistico: "JOSHY",
            competidorId: "THB-043",
            fotoUrl:
                "https://res.cloudinary.com/jomubz3a/image/upload/v1793038185/WhatsApp_Image_2026-10-26_at_12.01.10_PM_r25h96.jpg",
            puntos: 80,
        },
        plata: {
            nombreArtistico: "Chicle",
            competidorId: "THB-011",
            fotoUrl: "https://res.cloudinary.com/jomubz3a/image/upload/v1790140149/IMG_2534_j1wn2i.jpg",
            puntos: 74,
        },
        bronces: [
            {
                nombreArtistico: "CAP",
                competidorId: "THB-008",
                fotoUrl: "https://res.cloudinary.com/jomubz3a/image/upload/v1785478949/Cap_2_cwb4gv.jpg",
                puntos: 38,
            },
            {
                nombreArtistico: "Kraken",
                competidorId: "THB-044",
                fotoUrl: "https://res.cloudinary.com/jomubz3a/image/upload/v1793038713/IMG_1044_i2uhpf.jpg",
                puntos: 47,
            },
        ],
    },
    {
        categoria: "JUVENIL_GIRL",
        nombre: "Juvenil B-Girls",
        oro: {
            nombreArtistico: "Ollinlya",
            competidorId: "THB-047",
            fotoUrl:
                "https://res.cloudinary.com/jomubz3a/image/upload/v1793048738/728E3C5F-D902-4154-8405-E45A062EB065_jf9ckg.png",
            puntos: 77,
        },
        plata: {
            nombreArtistico: "MICHELLE",
            competidorId: "THB-071",
            fotoUrl:
                "https://res.cloudinary.com/jomubz3a/image/upload/v1793122213/WhatsApp_Image_2026-10-27_at_10.19.23_AM_pbtlia.jpg",
            puntos: 65,
        },
        bronces: [
            {
                nombreArtistico: "Bgirl Shamady",
                competidorId: "THB-049",
                fotoUrl: "https://res.cloudinary.com/jomubz3a/image/upload/v1793056928/1000278602_e1gosd.jpg",
                puntos: 35,
            },
            {
                nombreArtistico: "Selma",
                competidorId: "THB-059",
                fotoUrl:
                    "https://res.cloudinary.com/jomubz3a/image/upload/v1793074706/5AF6F7F9-D6D4-4EA8-A76E-ECD28A54747C_vch3gb.png",
                puntos: null,
            },
        ],
    },
    {
        categoria: "BGIRLS",
        nombre: "B-Girls",
        oro: {
            nombreArtistico: "Mafer",
            competidorId: "THB-040",
            fotoUrl:
                "https://res.cloudinary.com/jomubz3a/image/upload/v1792993301/b5151cde-cbd9-47ff-9b39-8289c5e91554_ghaual.jpg",
            puntos: 71,
        },
        plata: {
            nombreArtistico: "KADER",
            competidorId: "THB-073",
            fotoUrl:
                "https://res.cloudinary.com/jomubz3a/image/upload/v1793154772/WhatsApp_Image_2026-10-27_at_12.35.18_PM_nxtj56.jpg",
            puntos: 70,
        },
        bronces: [
            {
                nombreArtistico: "Kepsa",
                competidorId: "THB-024",
                fotoUrl:
                    "https://res.cloudinary.com/jomubz3a/image/upload/v1791959189/44E1C19B-C33A-4595-87D1-848E36D4273F_ntfvqo.jpg",
                puntos: 37,
            },
            {
                nombreArtistico: "MAFFLOW",
                competidorId: "THB-063",
                fotoUrl:
                    "https://res.cloudinary.com/jomubz3a/image/upload/v1793077509/WhatsApp_Image_2026-10-26_at_9.34.49_PM_g6yigs.jpg",
                puntos: 40,
            },
        ],
    },
    {
        categoria: "BBOYS",
        nombre: "B-Boys",
        oro: {
            nombreArtistico: "Kastrito",
            competidorId: "THB-036",
            fotoUrl: "https://res.cloudinary.com/jomubz3a/image/upload/v1792953085/IMG_2738_esshl9.jpg",
            puntos: 150,
        },
        plata: {
            nombreArtistico: "GATO",
            competidorId: "THB-045",
            fotoUrl:
                "https://res.cloudinary.com/jomubz3a/image/upload/v1793042632/WhatsApp_Image_2026-10-26_at_1.18.03_PM_hs09no.jpg",
            puntos: 129,
        },
        bronces: [
            {
                nombreArtistico: "Dash",
                competidorId: "THB-057",
                fotoUrl: "https://res.cloudinary.com/jomubz3a/image/upload/v1793073597/IMG_2194_ovxw4z.jpg",
                puntos: 36,
            },
            {
                nombreArtistico: "Dr Hill",
                competidorId: "THB-089",
                fotoUrl:
                    "https://res.cloudinary.com/jomubz3a/image/upload/v1793332337/e6ed46d8-787e-4743-b8b5-0ce4fa5bfa0d_ytuwl9.jpg",
                puntos: 46,
            },
        ],
    },
    {
        categoria: "OPEN_STYLE_1V1",
        nombre: "Open Style 1vs1",
        oro: {
            nombreArtistico: "C-SOUL",
            competidorId: "THB-051",
            fotoUrl:
                "https://res.cloudinary.com/jomubz3a/image/upload/v1793067528/WhatsApp_Image_2026-10-26_at_8.10.57_PM_pmha9i.jpg",
            puntos: 53,
        },
        plata: {
            nombreArtistico: "Infamus Dan",
            competidorId: "THB-104",
            fotoUrl:
                "https://res.cloudinary.com/jomubz3a/image/upload/v1793544249/853818d7-27c8-43cf-9993-1f052dfa905d_xptoaq.jpg",
            puntos: 51,
        },
        bronces: [
            {
                nombreArtistico: "HOMA",
                competidorId: "THB-065",
                fotoUrl:
                    "https://res.cloudinary.com/jomubz3a/image/upload/v1793078096/WhatsApp_Image_2026-10-26_at_10.55.57_PM_cobhhz.jpg",
                puntos: 55,
            },
            {
                nombreArtistico: "OSYANA",
                competidorId: "THB-028",
                fotoUrl:
                    "https://res.cloudinary.com/jomubz3a/image/upload/v1792286246/WhatsApp_Image_2026-10-17_at_7.16.51_PM_o2mwta.jpg",
                puntos: 50,
            },
        ],
    },
];
