import type { NextApiRequest, NextApiResponse } from "next";
import { engines } from "@utils/llm";

export default function list(req: NextApiRequest, res: NextApiResponse) {
    res.setHeader("Cache-Control", "no-store");
    if (req.method !== "GET") return res.status(405).end();
    res.json(Object.fromEntries(Object.entries(engines()).map(([id, config]) =>
        [id, config.url && config.model || ""])));
}
