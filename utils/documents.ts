import { DOCUMENT_MIB, splitPassages, DOCUMENT_PASSAGE_LIMIT } from "@utils/limits";
import { unzipSync, zipSync } from "fflate";
import { align, Slot } from "./inlineText";

export type DocumentPlan = {
    original: string;
    segments: string[];
    blocks?: Slot[][];
    render: (values: string[]) => { preview: string; data: Blob };
};

const letters = /\p{L}/u;
const invalid = () => new Error("Document endommagé ou format non pris en charge.");

function* linesWithSeparators(text: string) {
    let start = 0;
    const breaks = /\r\n|\n|\r/g;
    let match: RegExpExecArray | null;
    while ((match = breaks.exec(text))) {
        yield text.slice(start, match.index);
        yield match[0];
        start = match.index! + match[0].length;
    }
    yield text.slice(start);
}

export function textPlan(text: string, format = "txt", bom = false): DocumentPlan {
    if (!["txt", "srt", "vtt"].includes(format)) throw invalid();
    if (!text.trim() || text.includes("\0") || new Blob([text]).size > DOCUMENT_MIB * 1024 * 1024)
        throw new Error(`Texte vide, binaire ou supérieur à ${DOCUMENT_MIB} Mio.`);
    const segments: string[] = [];
    const tokens: (number | string)[] = [];
    const subtitle = format === "srt" || format === "vtt";
    if (format === "vtt" && !/^WEBVTT(?:\s|$)/.test(text)) throw invalid();
    let cue = false, skip = false, count = 0;
    // Iterate instead of allocating an array for every line of a dense file.
    const lines = linesWithSeparators(text);
    for (let item = lines.next(); !item.done; item = lines.next()) {
        const line = item.value;
        if (tokens.length > 500000)
            throw new Error("Trop de fragments pour le navigateur. Divisez le document.");
        if (subtitle) {
            if (!line.trim() && !/[\r\n]/.test(line)) cue = skip = false;
            if (!cue && /^(NOTE|STYLE|REGION|WEBVTT)(\s|$)/.test(line)) skip = true;
            if (!skip && /^(?:\d+:)?\d{2}:\d{2}[.,]\d{3}\s+-->\s+(?:\d+:)?\d{2}:\d{2}[.,]\d{3}/.test(line.trim())) {
                cue = true;
                count++;
                tokens.push(line);
                continue;
            }
            if (!cue) {
                tokens.push(line);
                continue;
            }
        }
        const parts = subtitle ? line.split(/(<[^>]+>|\{\\[^}]*\}|&(?:#\w+|\w+);)/g) : [line];
        parts.forEach((part, i) => {
            if (i % 2 || !letters.test(part)) {
                tokens.push(part);
                return;
            }
            const value = part.trim();
            tokens.push(part.slice(0, part.indexOf(value)), segments.length, part.slice(part.indexOf(value) + value.length));
            segments.push(value);
        });
    }
    if (subtitle && !count) throw invalid();
    return { original: text, segments, render(values) {
        const preview = tokens.map(t => typeof t === "number" ? values[t] : t).join("");
        return { preview, data: new Blob([bom ? "\uFEFF" : "", preview], { type: format === "vtt" ? "text/vtt;charset=utf-8" : "text/plain;charset=utf-8" }) };
    }};
}

// These exports have neither a ZIP comment nor ZIP64 records. Check the directory
// before handing the result to Word, including in the minified production build.
export function checkZipDirectory(bytes: Uint8Array, count: number) {
    if (bytes.length < 22) throw invalid();
    const end = bytes.length - 22;
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const start = view.getUint32(end + 16, true);
    if (view.getUint32(end, true) !== 0x06054b50 || view.getUint16(end + 10, true) !== count ||
        start >= end || view.getUint32(start, true) !== 0x02014b50 ||
        view.getUint32(end + 12, true) !== end - start) throw invalid();
}

export function wordPlan(data: Uint8Array): DocumentPlan {
    let size = 0, entries = 0;
    const files = unzipSync(data, { filter(entry) {
        size += entry.originalSize;
        if (++entries > 1500 || size > 40000000 || /(^|[/\\])\.\.([/\\]|$)|vbaProject|^__proto__$|^[/\\]/i.test(entry.name))
            throw invalid();
        return true;
    }});
    if (!files["word/document.xml"] || !files["[Content_Types].xml"]) throw invalid();
    const ns = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
    const groups: { nodes: Element[], text: string }[] = [];
    const blocks: Slot[][] = [];
    const serializer = new XMLSerializer();
    // Word splits text across runs even when the formatting is identical.
    // Keep semantic boundaries, combine adjacent identical runs, and translate
    // styled spans in the context of their paragraph using the EPUB aligner.
    function readParagraph(paragraph: Document | Element) {
        let group: { nodes: Element[], text: string, style: string, wrapper: Node | null } | undefined;
        let block: Slot[] = [];
        function flushGroup() {
            if (group && letters.test(group.text)) {
                block.push({ index: groups.length, text: group.text, marked: !!group.style });
                groups.push(group);
            } else if (group && block.length) flushBlock();
            group = undefined;
        }
        function flushBlock() {
            if (block.length) blocks.push(block);
            block = [];
        }
        const boundaries = new Set(["tab", "br", "cr", "drawing", "object", "fldChar", "instrText",
            "bookmarkStart", "bookmarkEnd", "footnoteReference", "endnoteReference"]);
        for (const node of Array.from(paragraph.getElementsByTagNameNS(ns, "*"))) {
            if (boundaries.has(node.localName)) { flushGroup(); flushBlock(); continue; }
            if (node.localName !== "t") continue;
            const run = node.parentElement;
            if (!run || run.localName !== "r") continue;
            const rPr = Array.from(run.children).find(child => child.localName === "rPr" && child.namespaceURI === ns);
            const style = rPr ? serializer.serializeToString(rPr) : "";
            const wrapper = run.parentNode;
            if (group && (group.style !== style || group.wrapper !== wrapper)) flushGroup();
            if (!group) group = { nodes: [], text: "", style, wrapper };
            group.nodes.push(node);
            group.text += node.textContent || "";
        }
        flushGroup();
        flushBlock();
    }
    const docs = Object.keys(files).filter(name => /^word\/(document|header\d+|footer\d+|footnotes|endnotes)\.xml$/.test(name))
        .map(name => {
            const xml = new TextDecoder("utf-8", { fatal: true }).decode(files[name]);
            if (/<!DOCTYPE/i.test(xml)) throw invalid();
            const doc = new DOMParser().parseFromString(xml, "application/xml");
            if (doc.querySelector("parsererror")) throw invalid();
            const paragraphs = Array.from(doc.getElementsByTagNameNS(ns, "p"));
            if (paragraphs.length) paragraphs.forEach(readParagraph);
            else readParagraph(doc);
            return { name, doc };
        });
    if (!groups.length) throw invalid();
    const originals = groups.map(group => group.text);
    const segments = originals.map(v => v.trim());
    return { original: originals.join("\n"), segments, blocks, render(values) {
        groups.forEach((group, i) => {
            const text = originals[i].replace(segments[i], () => values[i]);
            group.nodes.forEach((node, index) => { node.textContent = index === 0 ? text : ""; });
            if (/^\s|\s$/.test(text)) group.nodes[0].setAttributeNS("http://www.w3.org/XML/1998/namespace", "xml:space", "preserve");
        });
        docs.forEach(({ name, doc }) => {
            files[name] = new TextEncoder().encode(new XMLSerializer().serializeToString(doc));
        });
        const output = zipSync(files, { level: 2 });
        checkZipDirectory(output, Object.keys(files).length);
        return { preview: values.join("\n"), data: new Blob([output],
            { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }) };
    }};
}

// Keep a single request in flight so cancellation prevents all subsequent work.
export async function translatePlan(plan: DocumentPlan, send: (text: string) => Promise<string>,
    progress: (done: number, total: number) => void, limit = DOCUMENT_PASSAGE_LIMIT) {
    const cache = new Map<string, string>();
    const result: string[] = [];
    const total = plan.segments.length;
    progress(0, total);
    async function translateSegment(segment: string) {
        if (!cache.has(segment)) {
            const pieces = splitPassages(segment, limit);
            const translated: string[] = [];
            for (const piece of pieces) {
                if (!letters.test(piece)) translated.push(piece);
                else {
                    const value = await send(piece.trim());
                    translated.push(piece.replace(piece.trim(), () => value));
                }
            }
            cache.set(segment, translated.join(""));
        }
        return cache.get(segment)!;
    }
    if (plan.blocks) {
        let done = 0;
        for (const block of plan.blocks) {
            const parts = block.length === 1 ? [await translateSegment(block[0].text.trim())] :
                (await align(block, translateSegment)).parts;
            block.forEach((slot, index) => { result[slot.index] = parts[index]; });
            done += block.length;
            progress(done, total);
        }
    } else for (const segment of plan.segments) {
        result.push(await translateSegment(segment));
        progress(result.length, total);
    }
    return plan.render(result);
}
