import type { NextApiRequest, NextApiResponse } from "next";
import { availableEngines, engineEnabled } from "@utils/translationEngines";
import { getAvailableLanguages } from "lingva-scraper";
import { nllbAvailable } from "@utils/nllb";


export default async function list(req: NextApiRequest, res: NextApiResponse) {
    res.setHeader("Cache-Control", "no-store");
    if (req.method !== "GET") return res.status(405).end();
    const engine = req.query?.languages;
    if (engine !== undefined) {
        if (!engineEnabled(engine)) return res.status(400).end();
        try { return res.json(await getAvailableLanguages(engine)); }
        catch { return res.status(503).json({ error: "Translation provider language list is unavailable" }); }
    }
    const available = availableEngines();
    for (const entry of await nllbAvailable()) available[entry.engine] = entry.name;
    res.json(available);
}
