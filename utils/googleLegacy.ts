import type { NextApiResponse } from "next";
import { LangCode, mapGoogleCode } from "lingva-scraper";
import request, { Endpoint } from "lingva-scraper/dist/utils/request";
import { load } from "cheerio";

// Use the historical transport directly. Its high-level API reads a global
// provider and collapses rate limits and parsing failures into the same null.
export async function googleResponse(res: NextApiResponse, source: LangCode<"source">,
    target: LangCode<"target">, text: string, confirmed: unknown) {
    if (process.env.LINGVA_ENABLE_GOOGLE_SCRAPER !== "1")
        return res.status(503).json({ error: "Google historique est désactivé sur ce serveur." });
    if (confirmed !== true)
        return res.status(403).json({ error: "Confirmez l’envoi du texte à Google." });

    const pieces = text.match(/[\s\S]{1,600}(?:\s+|$)|[\s\S]{1,600}/gu)!;
    let translation = "";
    try {
        for (const piece of pieces) {
            if (res.destroyed) return;
            if (!/\p{L}/u.test(piece)) { translation += piece; continue; }
            const query = encodeURIComponent(piece.trim());
            const { data } = await request(Endpoint.TEXT).with({
                source: mapGoogleCode(source), target: mapGoogleCode(target), query
            }).promise;
            const value = typeof data === "string" && load(data)(".result-container").first().text().trim();
            if (!value || value.includes("#af-error-page")) throw Error();
            translation += piece.replace(piece.trim(), () => value);
        }
        return res.json({ translation, info: null, audio: {} });
    } catch (error) {
        const status = (error as { response?: { status?: number } })?.response?.status;
        if (status === 429 || status === 403)
            return res.status(status).json({ error: "Google refuse ou limite les requêtes (" + status + "). Réessayez plus tard ou sélectionnez LibreTranslate." });
        return res.status(502).json({ error: "Google historique indisponible. Aucun autre moteur n’a été utilisé." });
    }
}
