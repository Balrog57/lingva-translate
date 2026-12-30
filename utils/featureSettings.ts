import { settingsReader } from "./settingsCache";
import { renameSync, writeFileSync } from "fs";
import path from "path";
import { engineNames, featureNames, Switches } from "./switches";

const cached = settingsReader<Switches>();
const location = () => path.join(process.env.LINGVA_SETTINGS_DIR || "/home/libretranslate/.local", "switches.json");
export function switches(): Switches {
    let saved: Switches = {};
    try { saved = cached(location()); }
    catch (error) { if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error; }
    const primary = process.env.LINGVA_DEFAULT_ENGINE || process.env.LINGVA_TRANSLATION_PROVIDER || "google-scraper";
    const google = process.env.LINGVA_ENABLE_GOOGLE_SCRAPER ?? (primary === "google-scraper" ? "1" : "0");
    return Object.fromEntries([...Object.keys(featureNames), ...Object.keys(engineNames)].map(id => [
        id, saved[id] ?? (id !== "google-scraper" || google === "1")
    ]));
}
export function setSwitch(id: string, enabled: boolean) {
    const values = switches();
    if (!Object.prototype.hasOwnProperty.call(values, id) || typeof enabled !== "boolean") throw Error();
    values[id] = enabled;
    const dest = location();
    writeFileSync(dest + ".tmp", JSON.stringify(values), { mode: 0o600 });
    renameSync(dest + ".tmp", dest);
    return values;
}
