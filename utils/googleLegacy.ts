import { switches } from "@utils/featureSettings";
import { splitPassages, passageLimit } from "./limits";
import type { NextApiResponse } from "next";
import { LangCode, mapGoogleCode } from "lingva-scraper";
import * as parse from "lingva-scraper/dist/utils/parse";
import type { TranslationResult } from "lingva-scraper/dist/providers";
import request, { Endpoint } from "lingva-scraper/dist/utils/request";

// Lingva's information RPC already returns the translated sentences. Use it
// directly instead of requesting the mobile HTML page as a second step.
function translatedText(data: unknown) {
    if (typeof data !== "string") throw Error();
    for (const line of data.split("\n")) {
        if (!line.trimStart().startsWith("[[")) continue;
        const rows = JSON.parse(line);
        const row = rows.find((item: unknown[]) => item?.[0] === "wrb.fr" && item[1] === "MkEWBc");
        if (!row) continue;
        const payload = JSON.parse(row[2]);
        const groups = payload?.[1]?.[0];
        if (!Array.isArray(groups) || !groups.length) throw Error();
        const value = groups.map(group => {
            const parts = group?.[5];
            if (!Array.isArray(parts) || !parts.length) throw Error();
            return parts.map((part, index) => {
                if (typeof part?.[0] !== "string" || !part[0].length) throw Error();
                return (index && part[2] === true ? " " : "") + part[0];
            }).join("");
        }).join("\n");
        return { value, payload };
    }
    throw Error();
}

export async function googleTranslation(source: LangCode<"source">, target: LangCode<"target">,
    text: string, cancelled = () => false): Promise<TranslationResult> {
    const pieces = splitPassages(text, passageLimit("google-scraper"));
    let translation = "";
    let info: TranslationResult["info"] = null;
    for (const piece of pieces) {
        if (cancelled()) throw Error();
        if (!/\p{L}/u.test(piece)) { translation += piece; continue; }
        const args = JSON.stringify([[piece.trim(), mapGoogleCode(source), mapGoogleCode(target), true], [null]]);
        const body = "f.req=" + encodeURIComponent(JSON.stringify([[["MkEWBc", args, null, "generic"]]]));
        const { data } = await request(Endpoint.INFO).with({ body }).promise;
        const { value, payload } = translatedText(data);
        if (!value.trim()) throw Error();
        translation += piece.replace(piece.trim(), () => value.trim());
        if (pieces.length === 1 && payload[0]) {
            // Metadata can change independently of the translated sentences.
            try {
                info = {
                    detectedSource: source === "auto" ? parse.detected(payload) : undefined,
                    typo: parse.typo(payload),
                    pronunciation: { query: parse.pronunciation.query(payload), translation: parse.pronunciation.translation(payload) },
                    definitions: parse.list.definitions(payload), examples: parse.list.examples(payload),
                    similar: parse.list.similar(payload), extraTranslations: parse.list.translations(payload)
                };
            } catch { info = null; }
        }
    }
    return { translation, info };
}

export async function googleResponse(res: NextApiResponse, source: LangCode<"source">,
    target: LangCode<"target">, text: string, confirmed: unknown) {
    if (!switches()["google-scraper"])
        return res.status(503).json({ error: "Google historique est désactivé sur ce serveur." });
    if (confirmed !== true)
        return res.status(403).json({ error: "Confirmez l’envoi du texte à Google." });

    try {
        const result = await googleTranslation(source, target, text, () => !!res.destroyed);
        return res.json({ ...result, audio: {} });
    } catch (error) {
        const status = (error as { response?: { status?: number } })?.response?.status;
        if (status === 429 || status === 403)
            return res.status(status).json({ error: "Google refuse ou limite les requêtes (" + status + "). Réessayez plus tard ou sélectionnez un autre moteur." });
        return res.status(502).json({ error: "Google historique indisponible. Aucun autre moteur n’a été utilisé." });
    }
}
