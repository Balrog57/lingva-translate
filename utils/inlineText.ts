export type Slot = { index: number; text: string; marked: boolean };
type Send = (text: string, context?: string) => Promise<string>;
const letters = /\p{L}/u;
const normalized = (s: string) => s.trim().replace(/[\r\n\t ]+/g, " ");

export function phrase(block: Slot[]) {
    return normalized(block.map(s => s.text).join(""));
}

export function reconstruct(block: Slot[], parts: string[]) {
    return normalized(parts.map((s, i) => block[i].text.replace(block[i].text.trim(), () => s)).join(""));
}

// Validate both marker hints and isolated fragments against the whole translation.
export function recoverLayout(block: Slot[], parts: string[], sentence: string) {
    const source = phrase(block);
    let whole = normalized(sentence);
    if (!/[.!?。！？]$/u.test(source)) whole = whole.replace(/[.!?。！？]$/u, "");
    if (reconstruct(block, parts) === whole) return { parts, fallback: false };
    const words = whole.split(" ");
    const counts = parts.map(part => normalized(part).split(" ").length);
    if (counts.reduce((sum, n) => sum + n, 0) !== words.length) return;
    let offset = 0;
    const adjusted = counts.map(count => {
        const value = words.slice(offset, offset + count).join(" ");
        offset += count;
        return value;
    });
    if (adjusted.every(value => letters.test(value)) && reconstruct(block, adjusted) === whole)
        return { parts: adjusted, fallback: true };
}

export async function align(block: Slot[], send: Send) {
    const sentence = await send(phrase(block));
    if (block.length === 1) return { parts: [sentence], fallback: false };
    // A decorated first letter belongs to the first translated word.
    if (block.length === 2 && block[0].marked && Array.from(block[0].text).length === 1 &&
        !/^\s/.test(block[1].text) && Array.from(sentence).length > 1) {
        const [first, ...rest] = Array.from(sentence);
        return { parts: [first, rest.join("")], fallback: false };
    }
    const parts = block.map(() => "");
    let start = 0, pending = -1;
    let valid = true;
    for (let i = 0; i < block.length; i++) {
        if (!block[i].marked) {
            if (pending !== -1) { valid = false; break; }
            pending = i;
            continue;
        }
        const anchor = await send(normalized(block[i].text));
        const haystack = sentence.toLowerCase();
        let key = anchor.toLowerCase();
        // An isolated noun phrase may gain an article absent from the marked span.
        // Match only whole words and keep the article from the full translation.
        if (pending >= 0 && !haystack.includes(key, start)) {
            const noun = key.replace(/^(?:le|la|les|un|une|des|the|a|an)\s+/u, "");
            const at = haystack.indexOf(noun, start);
            if (noun !== key && at > start && /\s/u.test(haystack[at - 1]) &&
                !/[\p{L}\p{N}]/u.test(haystack[at + noun.length] || "")) key = noun;
        }
        const position = haystack.indexOf(key, start);
        if (position < 0 || haystack.indexOf(key, position + key.length) >= 0 ||
            (pending < 0 && sentence.slice(start, position).trim())) { valid = false; break; }
        if (pending >= 0) parts[pending] = sentence.slice(start, position).trim();
        parts[i] = sentence.slice(position, position + key.length);
        start = position + key.length;
        pending = -1;
    }
    if (pending >= 0) parts[pending] = sentence.slice(start).trim();
    else if (sentence.slice(start).trim()) valid = false;
    if (valid && parts.every(p => letters.test(p)) &&
        reconstruct(block, parts) === normalized(sentence))
        return { parts, fallback: false };
    // An adjective by itself may have the wrong gender. If both surrounding
    // phrases match exactly, recover the inflected phrase from the sentence.
    for (let i = 0; i < block.length; i++) parts[i] = await send(normalized(block[i].text));
    const marked = block.findIndex(slot => slot.marked);
    if (marked >= 0 && block.length <= 3 && block.filter(slot => slot.marked).length === 1 &&
        marked <= 1 && marked >= block.length - 2) {
        const left = marked === 1 ? parts[0] : "";
        const right = marked < block.length - 1 ? parts[marked + 1] : "";
        if (left.length + right.length < sentence.length &&
            sentence.slice(0, left.length).toLowerCase() === left.toLowerCase() &&
            sentence.slice(sentence.length - right.length).toLowerCase() === right.toLowerCase()) {
            const middle = sentence.slice(left.length, sentence.length - right.length).trim();
            const attempt = parts.slice();
            if (left) attempt[0] = sentence.slice(0, left.length);
            if (right) attempt[marked + 1] = sentence.slice(sentence.length - right.length);
            attempt[marked] = middle;
            if (letters.test(middle) && reconstruct(block, attempt) === normalized(sentence))
                return { parts: attempt, fallback: false };
        }
    }
    return recoverLayout(block, parts, sentence) ?? { parts, fallback: true };
}
