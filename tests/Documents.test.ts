import { TextDecoder, TextEncoder } from "util";
import { strToU8, zipSync } from "fflate";
import { checkZipDirectory, textPlan, translatePlan, wordPlan } from "../utils/documents";

Object.assign(global, { TextDecoder, TextEncoder });

it("preserves SRT markup, indexes and timestamps", () => {
    const source = "1\r\n00:00:00,000 --> 00:00:01,000\r\n<i>Hello</i> World\r\n";
    const plan = textPlan(source, "srt");
    expect(plan.segments).toEqual(["Hello", "World"]);
    expect(plan.render(["Bonjour", "Monde"]).preview).toBe(source.replace("Hello", "Bonjour").replace("World", "Monde"));
});

it("preserves VTT notes, voice tags and positioning", () => {
    const source = "WEBVTT\n\nNOTE avoid me\n\nCue name\n00:00.000 --> 00:02.000 align:start\n<v Bob>Welcome!</v>";
    const plan = textPlan(source, "vtt");
    expect(plan.segments).toEqual(["Welcome!"]);
    expect(plan.render(["Bienvenue !"]).preview).toBe(source.replace("Welcome!", "Bienvenue !"));
});

it.each(["vtt", "srt"])("rejects malformed %s", format => {
    expect(() => textPlan("No cue", format)).toThrow();
});

it("deduplicates repeats and reports progress", async () => {
    const send = jest.fn(async () => "Bonjour");
    const progress = jest.fn();
    const result = await translatePlan(textPlan("Hello\nHello\n123"), send, progress);
    expect(result.preview).toEqual("Bonjour\nBonjour\n123");
    expect(send).toHaveBeenCalledTimes(1);
    expect(progress).toHaveBeenLastCalledWith(2, 2);
});

it("bounds long segments without breaking surrogate pairs", async () => {
    const text = "😀a ".repeat(10000) + "end";
    const parts: string[] = [];
    const result = await translatePlan(textPlan(text), async part => { parts.push(part); return part; }, jest.fn());
    expect(result.preview).toEqual(text);
    expect(parts.length).toBeGreaterThan(10);
});

it("stops scheduling on cancellation", async () => {
    const send = jest.fn().mockRejectedValue(new Error("cancel"));
    await expect(translatePlan(textPlan("A\nB"), send, jest.fn())).rejects.toThrow("cancel");
    expect(send).toHaveBeenCalledTimes(1);
});

it("reads Word text runs without treating formatting as content", () => {
    const xml = '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:r><w:b/><w:t>Hello</w:t></w:r></w:document>';
    const archive = zipSync({ "[Content_Types].xml": strToU8("<Types/>"), "word/document.xml": strToU8(xml) });
    const plan = wordPlan(archive);
    expect(plan.segments).toEqual(["Hello"]);
    expect(plan.render(["Bonjour"]).preview).toBe("Bonjour");
});

it("rejects archives without Word content", () => {
    expect(() => wordPlan(zipSync({ "data": strToU8("wrong") }))).toThrow();
});

it("rejects a ZIP footer with a zeroed directory size", () => {
    const file = zipSync({ "word/document.xml": strToU8("test") });
    checkZipDirectory(file, 1);
    file.fill(0, file.length - 10, file.length - 6);
    expect(() => checkZipDirectory(file, 1)).toThrow();
});
