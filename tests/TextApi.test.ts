import handler from "../pages/api/text";
import { getEnrichedTranslation, getPronunciationAudio } from "lingva-scraper/dist/server";

jest.mock("lingva-scraper/dist/server", () => ({
    getEnrichedTranslation: jest.fn(), getPronunciationAudio: jest.fn()
}));

const original = process.env;
beforeEach(() => {
    process.env = { ...original, LINGVA_TRANSLATION_PROVIDER: "libretranslate", LINGVA_GOOGLE_API_KEY: "test-only-key" };
    jest.resetAllMocks();
    (getEnrichedTranslation as jest.Mock).mockResolvedValue({ translation: "Bonjour", info: { detectedSource: "en" } });
    (getPronunciationAudio as jest.Mock).mockResolvedValue([1, 2, 3]);
});
afterEach(() => { process.env = original; });

async function request(engine?: string) {
    const res = { setHeader: jest.fn(), status: jest.fn().mockReturnThis(), json: jest.fn(), end: jest.fn() } as any;
    await handler({ method: "POST", body: { source: "auto", target: "fr", query: "Hello", engine } } as any, res);
    return res;
}

it("uses Google Cloud through POST with pronunciation and dictionary enrichment", async () => {
    process.env.LINGVA_DICTIONARY_MODE = "wiktionary";
    const res = await request("google-cloud");
    expect(getEnrichedTranslation).toHaveBeenCalledWith("auto", "fr", "Hello", "google-cloud");
    expect(res.json).toHaveBeenCalledWith({ translation: "Bonjour", info: { detectedSource: "en" }, audio: { query: [1, 2, 3], translation: [1, 2, 3] } });
    expect(res.setHeader).toHaveBeenCalledWith("Cache-Control", "no-store");
});

it("uses the deployment provider by default", async () => {
    process.env.LINGVA_TRANSLATION_PROVIDER = "google-cloud";
    await request();
    expect(getEnrichedTranslation).toHaveBeenCalledWith("auto", "fr", "Hello", "google-cloud");
});

it("rejects remote engines in offline mode without contacting them", async () => {
    process.env.LINGVA_OFFLINE = "1";
    const res = await request("google-cloud");
    expect(res.status).toHaveBeenCalledWith(503);
    expect(getEnrichedTranslation).not.toHaveBeenCalled();
});
