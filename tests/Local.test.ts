import local from "../pages/api/local";
import transcribe from "../pages/api/transcribe";
import { translationProvider } from "lingva-scraper/dist/providers";
import { getTranslationWithDetection } from "lingva-scraper/dist/server";

jest.mock("lingva-scraper/dist/providers", () => ({
    translationProvider: jest.fn()
}));
jest.mock("lingva-scraper/dist/server", () => ({ getTranslationWithDetection: jest.fn() }));

const translate = getTranslationWithDetection as jest.Mock;
const provider = translationProvider as jest.Mock;

function request(text: string, method = "POST") {
    return { method, body: { text, source: "en", target: "fr" },
        headers: { "content-type": "application/octet-stream" } } as any;
}

function response() {
    return { setHeader: jest.fn(), status: jest.fn().mockReturnThis(), json: jest.fn(), end: jest.fn() } as any;
}

beforeEach(() => {
    jest.resetAllMocks();
    provider.mockReturnValue("libretranslate");
});

it("preserves indentation, line endings, blank lines and numbers", async () => {
    translate.mockResolvedValueOnce({ translation: "Bonjour" }).mockResolvedValueOnce({ translation: "Monde" });
    const res = response();
    await local(request("  Hello \r\n\r\n123\nWorld\t"), res);
    expect(res.json).toHaveBeenCalledWith({ translation: "  Bonjour \r\n\r\n123\nMonde\t" });
    expect(translate).toHaveBeenCalledTimes(2);
});

it("accepts long LibreTranslate passages by default", async () => {
    translate.mockResolvedValueOnce({ translation: "Bonjour" });
    const res = response();
    await local(request("a".repeat(20001)), res);
    expect(res.json).toHaveBeenCalledWith({ translation: "Bonjour" });
});

it.each([["", 400], ["line\n".repeat(101), 413]])("rejects invalid input %#", async (text, status) => {
    const res = response();
    await local(request(text as string), res);
    expect(res.status).toHaveBeenCalledWith(status);
    expect(translate).not.toHaveBeenCalled();
});

it("never falls back to Google", async () => {
    const old = process.env.LINGVA_ENABLE_GOOGLE_SCRAPER;
    delete process.env.LINGVA_ENABLE_GOOGLE_SCRAPER;
    const res = response();
    const req = request("secret");
    req.body.engine = "google-scraper";
    await local(req, res);
    expect(res.status).toHaveBeenCalledWith(503);
    expect(translate).not.toHaveBeenCalled();
    if (old) process.env.LINGVA_ENABLE_GOOGLE_SCRAPER = old;
});

it("uses the shared detection helper for automatic document translation", async () => {
    translate.mockResolvedValueOnce({ translation: "I love you" });
    const req = request("je t'aime");
    req.body.source = "auto";
    req.body.target = "en";
    const res = response();
    await local(req, res);
    expect(translate).toHaveBeenCalledWith("auto", "en", "je t'aime", "libretranslate");
    expect(res.json).toHaveBeenCalledWith({ translation: "I love you" });
});

it("does not return a partial document after a model failure", async () => {
    translate.mockResolvedValueOnce({ translation: "Bonjour" }).mockRejectedValueOnce(new Error("secret"));
    const res = response();
    await local(request("Hello\nWorld"), res);
    expect(res.status).toHaveBeenCalledWith(502);
    expect(JSON.stringify(res.json.mock.calls)).not.toMatch(/secret|Bonjour/);
});

it("requires a configured offline model", async () => {
    const old = process.env.LINGVA_WHISPER_MODEL;
    delete process.env.LINGVA_WHISPER_MODEL;
    try {
        const res = response();
        await transcribe(request(""), res);
        expect(res.status).toHaveBeenCalledWith(503);
    } finally {
        if (old) process.env.LINGVA_WHISPER_MODEL = old;
    }
});

it.each([local, transcribe])("requires POST %#", async handler => {
    const res = response();
    await handler(request("", "GET"), res);
    expect(res.status).toHaveBeenCalledWith(405);
});
