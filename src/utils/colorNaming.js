// Couleurs nommées : hex | anglais | français | espagnol | allemand
const TABLE = `
#000000|Black|Noir|Negro|Schwarz
#2F4F4F|Dark Slate Gray|Gris Ardoise Foncé|Gris Pizarra Oscuro|Dunkles Schiefergrau
#708090|Slate Gray|Gris Ardoise|Gris Pizarra|Schiefergrau
#778899|Light Slate Gray|Gris Ardoise Clair|Gris Pizarra Claro|Helles Schiefergrau
#696969|Dim Gray|Gris Foncé|Gris Oscuro|Dunkelgrau
#808080|Gray|Gris|Gris|Grau
#A9A9A9|Medium Gray|Gris Moyen|Gris Medio|Mittelgrau
#C0C0C0|Silver|Argent|Plata|Silber
#D3D3D3|Light Gray|Gris Clair|Gris Claro|Hellgrau
#DCDCDC|Gainsboro|Gainsboro|Gainsboro|Gainsboro
#F5F5F5|White Smoke|Blanc Fumé|Humo Blanco|Rauchweiß
#FFFFFF|White|Blanc|Blanco|Weiß
#800000|Maroon|Bordeaux|Granate|Kastanienrot
#8B0000|Dark Red|Rouge Foncé|Rojo Oscuro|Dunkelrot
#A52A2A|Brown|Brun|Marrón|Braun
#B22222|Firebrick|Brique|Ladrillo|Ziegelrot
#DC143C|Crimson|Cramoisi|Carmesí|Karmesinrot
#FF0000|Red|Rouge|Rojo|Rot
#FF6347|Tomato|Tomate|Tomate|Tomatenrot
#FF7F50|Coral|Corail|Coral|Koralle
#CD5C5C|Indian Red|Rouge Indien|Rojo Indio|Indischrot
#F08080|Light Coral|Corail Clair|Coral Claro|Helle Koralle
#E9967A|Dark Salmon|Saumon Foncé|Salmón Oscuro|Dunkler Lachs
#FA8072|Salmon|Saumon|Salmón|Lachs
#FFA07A|Light Salmon|Saumon Clair|Salmón Claro|Heller Lachs
#FF4500|Orange Red|Rouge Orangé|Rojo Anaranjado|Orangerot
#FF8C00|Dark Orange|Orange Foncé|Naranja Oscuro|Dunkelorange
#FFA500|Orange|Orange|Naranja|Orange
#FFD700|Gold|Or|Oro|Gold
#FFFF00|Yellow|Jaune|Amarillo|Gelb
#FFFFE0|Light Yellow|Jaune Clair|Amarillo Claro|Hellgelb
#FFFACD|Lemon Chiffon|Chiffon Citron|Gasa Limón|Zitronenchiffon
#FAFAD2|Light Goldenrod|Or Clair|Oro Claro|Helles Goldgelb
#FFEFD5|Papaya|Papaye|Papaya|Papaya
#FFE4B5|Moccasin|Mocassin|Mocasín|Mokassin
#FFDAB9|Peach|Pêche|Melocotón|Pfirsich
#EEE8AA|Pale Goldenrod|Verge d'Or Pâle|Vara de Oro Pálida|Blasse Goldrute
#F0E68C|Khaki|Kaki|Caqui|Khaki
#BDB76B|Dark Khaki|Kaki Foncé|Caqui Oscuro|Dunkles Khaki
#556B2F|Dark Olive|Olive Foncé|Oliva Oscuro|Dunkles Oliv
#808000|Olive|Olive|Oliva|Oliv
#6B8E23|Olive Drab|Vert Olive|Verde Oliva|Olivgrün
#9ACD32|Yellow Green|Jaune Vert|Amarillo Verdoso|Gelbgrün
#32CD32|Lime Green|Vert Citron|Verde Lima|Limettengrün
#00FF00|Lime|Citron Vert|Lima|Limette
#228B22|Forest Green|Vert Forêt|Verde Bosque|Waldgrün
#008000|Green|Vert|Verde|Grün
#006400|Dark Green|Vert Foncé|Verde Oscuro|Dunkelgrün
#7FFF00|Chartreuse|Chartreuse|Chartreuse|Chartreuse
#7CFC00|Lawn Green|Vert Pelouse|Verde Césped|Rasengrün
#ADFF2F|Green Yellow|Vert Jaune|Verde Amarillento|Grüngelb
#90EE90|Light Green|Vert Clair|Verde Claro|Hellgrün
#98FB98|Pale Green|Vert Pâle|Verde Pálido|Blassgrün
#8FBC8F|Dark Sea Green|Vert Mer Foncé|Verde Mar Oscuro|Dunkles Seegrün
#00FA9A|Medium Spring Green|Vert Printemps Moyen|Verde Primavera Medio|Mittleres Frühlingsgrün
#00FF7F|Spring Green|Vert Printemps|Verde Primavera|Frühlingsgrün
#2E8B57|Sea Green|Vert Mer|Verde Mar|Seegrün
#3CB371|Medium Sea Green|Vert Mer Moyen|Verde Mar Medio|Mittleres Seegrün
#20B2AA|Light Sea Green|Vert Mer Clair|Verde Mar Claro|Helles Seegrün
#66CDAA|Medium Aquamarine|Aigue-marine Moyen|Aguamarina Medio|Mittleres Aquamarin
#7FFFD4|Aquamarine|Aigue-marine|Aguamarina|Aquamarin
#008080|Teal|Sarcelle|Verde Azulado|Blaugrün
#008B8B|Dark Cyan|Cyan Foncé|Cian Oscuro|Dunkles Cyan
#00FFFF|Cyan|Cyan|Cian|Cyan
#E0FFFF|Light Cyan|Cyan Clair|Cian Claro|Helles Cyan
#AFEEEE|Pale Turquoise|Turquoise Pâle|Turquesa Pálido|Blasses Türkis
#40E0D0|Turquoise|Turquoise|Turquesa|Türkis
#48D1CC|Medium Turquoise|Turquoise Moyen|Turquesa Medio|Mittleres Türkis
#00CED1|Dark Turquoise|Turquoise Foncé|Turquesa Oscuro|Dunkles Türkis
#5F9EA0|Cadet Blue|Bleu Cadet|Azul Cadete|Kadettenblau
#4682B4|Steel Blue|Bleu Acier|Azul Acero|Stahlblau
#B0C4DE|Light Steel Blue|Bleu Acier Clair|Azul Acero Claro|Helles Stahlblau
#B0E0E6|Powder Blue|Bleu Poudre|Azul Polvo|Pulverblau
#ADD8E6|Light Blue|Bleu Clair|Azul Claro|Hellblau
#87CEEB|Sky Blue|Bleu Ciel|Azul Cielo|Himmelblau
#87CEFA|Light Sky Blue|Bleu Ciel Clair|Azul Cielo Claro|Helles Himmelblau
#00BFFF|Deep Sky Blue|Bleu Ciel Profond|Azul Cielo Intenso|Tiefes Himmelblau
#1E90FF|Dodger Blue|Bleu Dodger|Azul Dodger|Dodgerblau
#6495ED|Cornflower Blue|Bleuet|Azul Aciano|Kornblumenblau
#4169E1|Royal Blue|Bleu Royal|Azul Real|Königsblau
#0000FF|Blue|Bleu|Azul|Blau
#0000CD|Medium Blue|Bleu Moyen|Azul Medio|Mittelblau
#00008B|Dark Blue|Bleu Foncé|Azul Oscuro|Dunkelblau
#000080|Navy|Marine|Azul Marino|Marineblau
#191970|Midnight Blue|Bleu Minuit|Azul Medianoche|Mitternachtsblau
#FFF0F5|Lavender Blush|Lavande Rosée|Lavanda Rosada|Lavendelrosa
#D8BFD8|Thistle|Chardon|Cardo|Distel
#DDA0DD|Plum|Prune|Ciruela|Pflaume
#EE82EE|Violet|Violet|Violeta|Violett
#DA70D6|Orchid|Orchidée|Orquídea|Orchidee
#FF00FF|Magenta|Magenta|Magenta|Magenta
#BA55D3|Medium Orchid|Orchidée Moyen|Orquídea Medio|Mittlere Orchidee
#9370DB|Medium Purple|Violet Moyen|Púrpura Medio|Mittelviolett
#8A2BE2|Blue Violet|Bleu Violet|Azul Violeta|Blauviolett
#9400D3|Dark Violet|Violet Foncé|Violeta Oscuro|Dunkelviolett
#9932CC|Dark Orchid|Orchidée Foncé|Orquídea Oscuro|Dunkle Orchidee
#8B008B|Dark Magenta|Magenta Foncé|Magenta Oscuro|Dunkles Magenta
#800080|Purple|Pourpre|Púrpura|Purpur
#4B0082|Indigo|Indigo|Índigo|Indigo
#483D8B|Dark Slate Blue|Bleu Ardoise Foncé|Azul Pizarra Oscuro|Dunkles Schieferblau
#6A5ACD|Slate Blue|Bleu Ardoise|Azul Pizarra|Schieferblau
#7B68EE|Medium Slate Blue|Bleu Ardoise Moyen|Azul Pizarra Medio|Mittleres Schieferblau
#FFC0CB|Pink|Rose|Rosa|Rosa
#FFB6C1|Light Pink|Rose Clair|Rosa Claro|Hellrosa
#FF69B4|Hot Pink|Rose Vif|Rosa Vivo|Leuchtendes Rosa
#FF1493|Deep Pink|Rose Profond|Rosa Intenso|Tiefrosa
#C71585|Medium Violet Red|Rouge Violet Moyen|Rojo Violeta Medio|Mittleres Violettrot
#DB7093|Pale Violet Red|Rouge Violet Pâle|Rojo Violeta Pálido|Blasses Violettrot
#FFF8DC|Cornsilk|Soie de Maïs|Seda de Maíz|Maisseide
#FFEBCD|Blanched Almond|Amande Blanchie|Almendra Blanqueada|Blanchierte Mandel
#FFE4C4|Bisque|Bisque|Bisque|Biskuit
#FFDEAD|Navajo White|Blanc Navajo|Blanco Navajo|Navajoweiß
#F5DEB3|Wheat|Blé|Trigo|Weizen
#DEB887|Burlywood|Bois Clair|Madera Clara|Helles Holz
#D2B48C|Tan|Beige Foncé|Bronceado|Hautfarben
#BC8F8F|Rosy Brown|Brun Rosé|Marrón Rosado|Rosenbraun
#F4A460|Sandy Brown|Brun Sable|Marrón Arena|Sandbraun
#DAA520|Goldenrod|Verge d'Or|Vara de Oro|Goldrute
#B8860B|Dark Goldenrod|Verge d'Or Foncé|Vara de Oro Oscura|Dunkle Goldrute
#CD853F|Peru|Pérou|Perú|Peru
#D2691E|Chocolate|Chocolat|Chocolate|Schokolade
#8B4513|Saddle Brown|Brun Selle|Marrón Cuero|Sattelbraun
#A0522D|Sienna|Sienne|Siena|Siena
`;

const COLORS = TABLE.trim().split('\n').map((line) => {
    const [hex, en, fr, es, de] = line.split('|');
    const n = parseInt(hex.slice(1), 16);
    return { r: n >> 16, g: (n >> 8) & 255, b: n & 255, names: { en, fr, es, de } };
});

// Nom de la couleur connue la plus proche (distance euclidienne RVB)
export const getColorName = (hex, language = 'en') => {
    const n = parseInt(hex.slice(1), 16);
    const r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    let closest = COLORS[0];
    let min = Infinity;
    for (const color of COLORS) {
        const distance = (r - color.r) ** 2 + (g - color.g) ** 2 + (b - color.b) ** 2;
        if (distance < min) {
            min = distance;
            closest = color;
        }
    }
    return closest.names[language.slice(0, 2)] || closest.names.en;
};
