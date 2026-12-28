import { TextDecoder, TextEncoder } from "util";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { epubPlan, bookChunks } from "../utils/epub";

Object.assign(global, { TextDecoder, TextEncoder });
const path = "OPS/Ch/part one.xhtml";
const stylesheet = "p {font-family: 'Test'; margin: 0 2em}";
const ncx = '<ncx><docAuthor><text>Author</text></docAuthor><navLabel><text>Book</text></navLabel></ncx>';
const opf = '<package xmlns:dc="http://purl.org/dc/elements/1.1/"><metadata><dc:title>Book</dc:title><dc:language>en</dc:language></metadata>' +
    '<manifest><item id="a" media-type="application/xhtml+xml" href="./Ch/part%20one.xhtml"/>' +
    '<item id="b" media-type="application/x-dtbncx+xml" href="toc.ncx"/></manifest>' +
    '<spine><itemref idref="a"/></spine></package>';
const content = (body: string) => '<?xml version="1.0"?>\r\n<!DOCTYPE html><html xmlns="http://www.w3.org/1999/xhtml">' +
    '<head><title>Book</title><style>body{ color: blue }</style></head><body>' + body + '</body></html>';

function book(body: string, extra: Record<string, Uint8Array> = {}) {
    return zipSync({
        "mimetype": [strToU8("application/epub+zip"), { level: 0 }],
        "META-INF/container.xml": strToU8('<container><rootfiles><rootfile full-path="OPS/package.opf"/></rootfiles></container>'),
        "OPS/package.opf": strToU8(opf), "OPS/toc.ncx": strToU8(ncx), "OPS/theme.css": strToU8(stylesheet),
        "OPS/cover.png": new Uint8Array([0, 7, 255]), "OPS/type.woff": new Uint8Array([1, 200]),
        [path]: strToU8(content(body)), ...extra
    });
}

async function unpack(data: Blob) {
    const bytes = await new Promise<Uint8Array>(resolve => {
        const reader = new FileReader();
        reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
        reader.readAsArrayBuffer(data);
    });
    expect(strFromU8(bytes.slice(30, 38))).toBe("mimetype");
    expect(bytes[8]).toBe(0);
    expect(bytes[28]).toBe(0);
    return unzipSync(bytes);
}

const signal = () => new AbortController().signal;
it("keeps literal XML tags and attributes, translates a complete paragraph and preserves unrelated bytes", async () => {
    const body = "<!-- origin --><p id='p' title='a > b'>The <em class='accent'>blue house</em> is here.</p>" +
        '<pre>raw</pre><script>window.test=1</script><div translate="no">Ignore</div>' +
        '<a href="#p"><sup>1</sup></a><code>x = 3</code><svg><text>Caption</text></svg>';
    const plan = epubPlan(book(body));
    expect(plan.source).toBe("en");
    expect(plan.chapters).toBe(1);
    const translations: Record<string,string> = { Book: "Livre", "The blue house is here.": "La maison bleue est ici.", "blue house": "maison bleue" };
    const handler = jest.fn(async (value: string) => translations[value]);
    const result = await plan.translate("en", "fr", handler, jest.fn(), signal());
    expect(result.fallback).toBe(0);
    expect(handler).toHaveBeenCalledTimes(3);
    const files = await unpack(result.data);
    expect(strFromU8(files[path])).toBe(content(body.replace("The ", "La ").replace("blue house", "maison bleue")
        .replace("is here.", "est ici.")).replace("Book", "Livre"));
    expect(strFromU8(files["OPS/package.opf"])).toBe(opf.replace("Book", "Livre").replace(">en<", ">fr<"));
    expect(strFromU8(files["OPS/toc.ncx"])).toBe(ncx.replace("Book", "Livre"));
    expect(strFromU8(files["OPS/theme.css"])).toBe(stylesheet);
    expect(Array.from(files["OPS/cover.png"])).toEqual([0, 7, 255]);
    expect(Array.from(files["OPS/type.woff"])).toEqual([1, 200]);
});

it("escapes returned markup and preserves link boundaries when a phrase moves", async () => {
    const plan = epubPlan(book('<p>Hello <a href="x">world</a></p>'));
    const output = await plan.translate("en", "fr", async s => s === "Hello" ? "Bon & <jour>" : "Monde", jest.fn(), signal());
    expect(output.fallback).toBe(1);
    expect(strFromU8((await unpack(output.data))[path])).toContain('Bon &amp; &lt;jour&gt; <a href="x">Monde</a>');
});

it("retains a drop cap on a whole translated word", async () => {
    const plan = epubPlan(book('<p><span class="cap">H</span>ello</p>'));
    const output = await plan.translate("en", "fr", async s => s === "Hello" ? "Bonjour" : s, jest.fn(), signal());
    expect(strFromU8((await unpack(output.data))[path])).toContain('<span class="cap">B</span>onjour');
});

it("resumes successful blocks only, clearing cached text when the pair changes", async () => {
    const plan = epubPlan(book("<p>First</p><p>Second</p>"));
    const stop = new AbortController();
    const send = jest.fn(async s => { if (s === "Second") stop.abort(); return s; });
    await expect(plan.translate("en", "fr", send, jest.fn(), stop.signal)).rejects.toThrow();
    const next = jest.fn(async s => s);
    await plan.translate("en", "fr", next, jest.fn(), signal());
    expect(next.mock.calls).toEqual([["Second"]]);
    await plan.translate("fr", "en", next, jest.fn(), signal());
    expect(next).toHaveBeenCalledTimes(4);
});

it.each(["META-INF/signatures.xml", "META-INF/encryption.xml", "../invalid", "mimetype", "OPS/package.opf"])
("rejects invalid or protected resources (%s)", name => {
    expect(() => epubPlan(book("<p>Book</p>", { [name]: strToU8("<bad/>") }))).toThrow();
});

it("rejects broken XML and missing chapters", () => {
    expect(() => epubPlan(book("<p>broken"))).toThrow();
    expect(() => epubPlan(book("text", { "OPS/package.opf": strToU8(opf.replace("one.xhtml", "gone.xhtml")) }))).toThrow();
});

it("keeps grammatical agreement across formatting using exact context", async () => {
    const plan = epubPlan(book("<p>The garden is <strong>very beautiful</strong> in summer.</p>"));
    const map: Record<string, string> = {
        "The garden is very beautiful in summer.": "Le jardin est très beau en été.",
        "The garden is": "Le jardin est", "very beautiful": "très belle", "in summer.": "En été."
    };
    const value = await plan.translate("en", "fr", async s => map[s] || s, jest.fn(), signal());
    expect(value.fallback).toBe(0);
    expect(strFromU8((await unpack(value.data))[path])).toContain("<strong>très beau</strong>");
});

it("preserves the layout flag, font obfuscation and internal links", async () => {
    const encryption = '<encryption><EncryptionMethod Algorithm="http://www.idpf.org/2008/embedding"/></encryption>';
    const plan = epubPlan(book('<p><a href="#n">Note</a> <i>Today</i></p>', {
        "META-INF/encryption.xml": strToU8(encryption),
        "OPS/package.opf": strToU8(opf.replace("<metadata>", '<metadata><meta property="rendition:layout">pre-paginated</meta>'))
    }));
    expect(plan.fixed).toBe(true);
    const result = await plan.translate("en", "fr", async s => s === "Today" ? "Aujourd’hui" : s, jest.fn(), signal());
    const files = await unpack(result.data);
    expect(strFromU8(files[path])).toContain('<a href="#n">Note</a> <i>Aujourd’hui</i>');
    expect(strFromU8(files["META-INF/encryption.xml"])).toBe(encryption);
});

it.each(["utf-16le", "utf-16be"])("keeps the byte order and markup of %s chapters", async encoding => {
    const original = content("<p>House</p>").replace('version="1.0"', 'version="1.0" encoding="UTF-16"');
    const data = Buffer.from("\uFEFF" + original, "utf16le");
    if (encoding === "utf-16be") data.swap16();
    const plan = epubPlan(book("", { [path]: data }));
    const result = await plan.translate("en", "fr", async s => s === "House" ? "Maison" : s, jest.fn(), signal());
    const bytes = (await unpack(result.data))[path];
    expect(Array.from(bytes.slice(0, 2))).toEqual(Array.from(data.slice(0, 2)));
    expect(new TextDecoder(encoding).decode(bytes)).toEqual(original.replace("House", "Maison"));
});

it("keeps context inside each section and isolates cached translations by engine", async () => {
    const plan = epubPlan(book("<p>First line.</p><p>Second line.</p>"));
    const send = jest.fn(async (value: string, context?: string) => value === "First line." ? "Première ligne." : value);
    await plan.translate("en", "fr", send, jest.fn(), signal(), "ollama");
    expect(send).toHaveBeenCalledWith("Second line.", expect.stringContaining("Première ligne."));
    const count = send.mock.calls.length;
    await plan.translate("en", "fr", send, jest.fn(), signal(), "ollama");
    expect(send.mock.calls).toHaveLength(count);
    await plan.translate("en", "fr", send, jest.fn(), signal(), "custom");
    expect(send.mock.calls).toHaveLength(count * 2);
    expect(plan.outline.some(item => item.path === path && item.count >= 2)).toBe(true);
});

it("splits long passages at sentence boundaries without discarding text", () => {
    const sentence = "The garden was quiet. ".repeat(45).trim();
    const text = sentence + " " + "A".repeat(900) + ".";
    const pieces = bookChunks(text);
    expect(pieces[0]).toBe(sentence);
    expect(pieces.join("")).toBe(text);
});

it("preserves the article of the complete sentence around an emphasized noun", async () => {
    const plan = epubPlan(book("<p>He lives in a <em>blue house</em> near the river.</p>"));
    const result = await plan.translate("en", "fr", async text => {
        if (text.startsWith("He lives")) return "Il habite une maison bleue près du fleuve.";
        return text === "blue house" ? "La maison bleue" : text;
    }, jest.fn(), signal(), "ollama");
    expect(strFromU8((await unpack(result.data))[path])).toContain("Il habite une <em>maison bleue</em> près du fleuve.");
    expect(result.fallback).toBe(0);
});
