import { getAvailableLanguages, languageList } from "lingva-scraper";
import { getEnrichedTranslation } from "lingva-scraper/dist/server";
import { switches } from "./featureSettings";
import { googleTranslation } from "./googleLegacy";

function primary() {
    return process.env.LINGVA_DEFAULT_ENGINE || process.env.LINGVA_TRANSLATION_PROVIDER || "google-scraper";
}

// Compatibility routes have no engine selector. Never switch providers on error.
export const defaultTranslation: typeof getEnrichedTranslation = (source, target, query) => {
    const engine = primary();
    if (switches()[engine] === false) return Promise.reject(Error("Disabled engine"));
    if (engine === "google-scraper") return googleTranslation(source, target, query);
    if (engine !== process.env.LINGVA_TRANSLATION_PROVIDER) return Promise.reject(Error("Unavailable engine"));
    return getEnrichedTranslation(source, target, query);
};

export const defaultLanguages = () => primary() === "google-scraper" ?
    Promise.resolve(languageList) : getAvailableLanguages();
