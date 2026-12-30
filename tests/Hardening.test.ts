import { EventEmitter } from "events";
import { admit } from "../utils/admission";
import { engineUrl } from "../utils/engineSettings";
import { llmResponse } from "../utils/llm";

const prior = process.env;
const original = global.fetch;
beforeEach(() => {
    process.env = { ...prior, LINGVA_CUSTOM_URL: "http://localhost:9000/v1", LINGVA_CUSTOM_MODEL: "test" };
});
afterEach(() => { process.env = prior; global.fetch = original; jest.useRealTimers(); });

function response() {
    return Object.assign(new EventEmitter(), { setHeader: jest.fn(), status: jest.fn().mockReturnThis(), json: jest.fn() });
}

it("limits concurrent jobs and releases each socket once", () => {
    const req = { socket: { remoteAddress: "127.0.0.42" } } as any;
    const jobs = Array.from({ length: 24 }, response);
    jobs.forEach(res => expect(admit(req, res as any)).toBe(true));
    const extra = response();
    expect(admit(req, extra as any)).toBe(false);
    expect(extra.status).toHaveBeenCalledWith(429);
    jobs[0].emit("finish");
    jobs[0].emit("close");
    expect(admit(req, extra as any)).toBe(true);
    expect(admit(req, response() as any)).toBe(false);
    jobs.forEach(r => r.emit("close"));
    extra.emit("close");
});

it("checks canonical origins and keeps authorized LAN addresses", () => {
    for (const url of ["http://169.254.169.254", "http://[fe80::1]", "http://user:secret@host", "file:///test"])
        expect(() => engineUrl(url)).toThrow();
    process.env.LINGVA_ENGINE_ORIGINS = "http://localhost:9000";
    expect(engineUrl("http://localhost:9000/v1").pathname).toBe("/v1");
    expect(() => engineUrl("http://localhost:9001/v1")).toThrow();
});

it.each([[401, 502], [429, 503]])("returns safe errors for HTTP %i", async (status, expected) => {
    global.fetch = jest.fn().mockResolvedValue({ ok: false, status });
    const res = response();
    await llmResponse(res as any, "custom", "Private text", "en", "fr");
    expect(res.status).toHaveBeenCalledWith(expected);
    expect(JSON.stringify(res.json.mock.calls)).not.toContain("Private text");
});

it("gives each passage its own timeout", async () => {
    jest.useFakeTimers();
    global.fetch = jest.fn().mockImplementation(async (_url, init) => {
        jest.advanceTimersByTime(70000);
        if (init.signal.aborted) throw Error();
        return { ok: true, json: async () => ({ choices: [{ finish_reason: "stop", message: { content: "OK" } }] }) };
    });
    const res = response();
    await llmResponse(res as any, "custom", "a".repeat(1500), "en", "fr");
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ translation: "OKOK" }));
    expect(jest.getTimerCount()).toBe(0);
});
