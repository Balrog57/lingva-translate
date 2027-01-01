import request from "lingva-scraper/dist/utils/request";
import { googleResponse } from "../utils/googleLegacy";

jest.mock("lingva-scraper/dist/utils/request", () => ({
    __esModule: true, default: jest.fn(), Endpoint: { INFO: "info" }
}));

const transport = request as jest.Mock;
const original = process.env;
function response() {
    return { status: jest.fn().mockReturnThis(), json: jest.fn() } as any;
}
beforeEach(() => {
    process.env = { ...original, LINGVA_ENABLE_GOOGLE_SCRAPER: "1", LINGVA_TRANSLATION_PROVIDER: "libretranslate" };
    transport.mockReset();
});
afterEach(() => { process.env = original; });

it("respects the server switch", async () => {
    const res = response();
    delete process.env.LINGVA_ENABLE_GOOGLE_SCRAPER;
    await googleResponse(res, "en", "fr", "Hello");
    expect(res.status).toHaveBeenCalledWith(503);
    expect(transport).not.toHaveBeenCalled();
});
it("uses the historical Lingva transport without switching the process provider", async () => {
    const res = response();
    const send = jest.fn((_params: { body: string }) => ({ promise: Promise.resolve({ data: rpc([["Bonjour & salut"]]) }) }));
    transport.mockReturnValue({ with: send });
    await googleResponse(res, "auto", "fr", "  Hello & hi!  ");
    expect(transport).toHaveBeenCalledWith("info");
    const body = send.mock.calls[0][0].body;
    const frame = JSON.parse(decodeURIComponent(body.slice(6)))[0][0];
    expect(frame[0]).toBe("MkEWBc");
    expect(JSON.parse(frame[1])).toEqual([["Hello & hi!", "auto", "fr", true], [null]]);
    expect(res.json).toHaveBeenCalledWith({ translation: "  Bonjour & salut  ", info: null, audio: {} });
    expect(process.env.LINGVA_TRANSLATION_PROVIDER).toBe("libretranslate");
});
it.each([403, 429, 502])("stops at the first rejection and does not echo the query (%i)", async status => {
    const res = response();
    transport.mockReturnValue({ with: () => ({ promise: Promise.reject({ response: { status } }) }) });
    await googleResponse(res, "en", "fr", "secret ".repeat(200));
    expect(res.status).toHaveBeenCalledWith(status);
    expect(transport).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(res.json.mock.calls)).not.toContain("secret");
});
it("rejects a response without a translation", async () => {
    const res = response();
    transport.mockReturnValue({ with: () => ({ promise: Promise.resolve({ data: "<html>Unavailable</html>" }) }) });
    await googleResponse(res, "en", "fr", "Hello");
    expect(res.status).toHaveBeenCalledWith(502);
});

function rpc(parts: unknown[]) {
    const data = [null, [[[null, null, null, null, null, parts]]]];
    return ")]}'\n\n123\n" + JSON.stringify([["wrb.fr", "MkEWBc", JSON.stringify(data)]]);
}
it("joins translated sentences and keeps line breaks", async () => {
    const res = response();
    const data = rpc([["Bonjour !"], ["Ça va ?", null, true], ["\nOui."]]);
    transport.mockReturnValue({ with: () => ({ promise: Promise.resolve({ data }) }) });
    await googleResponse(res, "en", "fr", "Hi! How are you?\nYes.");
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ translation: "Bonjour ! Ça va ?\nOui." }));
});
it("never exports a partial translation for a malformed sentence", async () => {
    const res = response();
    const data = rpc([["Bonjour"], [null]]);
    transport.mockReturnValue({ with: () => ({ promise: Promise.resolve({ data }) }) });
    await googleResponse(res, "en", "fr", "Hi. How are you?");
    expect(res.status).toHaveBeenCalledWith(502);
});

it("defaults to Google without an Argos provider and keeps detected languages", async () => {
    delete process.env.LINGVA_TRANSLATION_PROVIDER;
    delete process.env.LINGVA_DEFAULT_ENGINE;
    delete process.env.LINGVA_ENABLE_GOOGLE_SCRAPER;
    const payload = [[null, null, "en"], [[[null, null, null, null, null, [["Bonjour"]]]]], "en"];
    const data = ")]}'\n\n123\n" + JSON.stringify([["wrb.fr", "MkEWBc", JSON.stringify(payload)]]);
    transport.mockReturnValue({ with: () => ({ promise: Promise.resolve({ data }) }) });
    const res = response();
    await googleResponse(res, "auto", "fr", "Hello");
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        translation: "Bonjour", info: expect.objectContaining({ detectedSource: "en" })
    }));
});

it("uses the same RPC for compatibility routes when Argos is also installed", async () => {
    process.env.LINGVA_DEFAULT_ENGINE = "google-scraper";
    transport.mockReturnValue({ with: () => ({ promise: Promise.resolve({ data: rpc([["Bonjour"]]) }) }) });
    const { defaultTranslation } = await import("../utils/defaultTranslation");
    expect((await defaultTranslation("en", "fr", "Hello")).translation).toBe("Bonjour");
    process.env.LINGVA_ENABLE_GOOGLE_SCRAPER = "0";
    await expect(defaultTranslation("en", "fr", "Hello")).rejects.toThrow();
    expect(transport).toHaveBeenCalledTimes(1);
});

it("does not pass compatibility queries to Google implicitly", async () => {
    delete process.env.LINGVA_DEFAULT_ENGINE;
    process.env.LINGVA_TRANSLATION_PROVIDER = "google-scraper";
    const { defaultTranslation } = await import("../utils/defaultTranslation");
    await expect(defaultTranslation("fr", "en", "Texte privé")).rejects.toThrow();
    expect(transport).not.toHaveBeenCalled();
});
