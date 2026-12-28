import request from "lingva-scraper/dist/utils/request";
import { googleResponse } from "../utils/googleLegacy";

jest.mock("lingva-scraper/dist/utils/request", () => ({
    __esModule: true, default: jest.fn(), Endpoint: { TEXT: "text" }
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

it("requires both opt-in on the server and explicit confirmation", async () => {
    const res = response();
    await googleResponse(res, "en", "fr", "Hello", false);
    expect(res.status).toHaveBeenCalledWith(403);
    delete process.env.LINGVA_ENABLE_GOOGLE_SCRAPER;
    await googleResponse(res, "en", "fr", "Hello", true);
    expect(res.status).toHaveBeenCalledWith(503);
    expect(transport).not.toHaveBeenCalled();
});
it("uses the historical Lingva transport without switching the process provider", async () => {
    const res = response();
    const send = jest.fn(() => ({ promise: Promise.resolve({ data: '<div class="result-container">Bonjour &amp; salut</div>' }) }));
    transport.mockReturnValue({ with: send });
    await googleResponse(res, "auto", "fr", "  Hello & hi!  ", true);
    expect(send).toHaveBeenCalledWith({ source: "auto", target: "fr", query: "Hello%20%26%20hi!" });
    expect(res.json).toHaveBeenCalledWith({ translation: "  Bonjour & salut  ", info: null, audio: {} });
    expect(process.env.LINGVA_TRANSLATION_PROVIDER).toBe("libretranslate");
});
it.each([403, 429, 502])("stops at the first rejection and does not echo the query (%i)", async status => {
    const res = response();
    transport.mockReturnValue({ with: () => ({ promise: Promise.reject({ response: { status } }) }) });
    await googleResponse(res, "en", "fr", "secret ".repeat(200), true);
    expect(res.status).toHaveBeenCalledWith(status);
    expect(transport).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(res.json.mock.calls)).not.toContain("secret");
});
it("rejects a response without a translation", async () => {
    const res = response();
    transport.mockReturnValue({ with: () => ({ promise: Promise.resolve({ data: "<html>Unavailable</html>" }) }) });
    await googleResponse(res, "en", "fr", "Hello", true);
    expect(res.status).toHaveBeenCalledWith(502);
});
