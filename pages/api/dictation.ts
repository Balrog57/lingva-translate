import { admit } from "@utils/admission";
import type { NextApiRequest, NextApiResponse } from "next";
import { installedModels, tinyPacks } from "../../utils/installedModels";

export default function capabilities(req: NextApiRequest, res: NextApiResponse) {
    if (!admit(req, res)) return;
    res.setHeader("Cache-Control", "no-store");
    if (req.method !== "GET") return res.status(405).end();
    res.json({ models: Object.keys(installedModels()), tinyLanguages: tinyPacks().flatMap(pack => pack.split("-")) });
}
