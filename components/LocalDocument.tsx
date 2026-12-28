import { epubPlan } from "@utils/epub";
import { useEffect, useRef, useState } from "react";
import { Button, Input, Progress, Stack, Text, Textarea, VStack } from "@chakra-ui/react";
import { DocumentPlan, textPlan, translatePlan, wordPlan } from "@utils/documents";

async function post(url: string, body: BodyInit, type: string, signal: AbortSignal) {
    const response = await fetch(url, { method: "POST", body, signal, headers: { "Content-Type": type } });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data) throw new Error(data?.error || "Le serveur ne répond pas.");
    return data;
}

function download(name: string, content: Blob | string) {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(typeof content === "string" ?
        new Blob([content], { type: "text/plain;charset=utf-8" }) : content);
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

type Props = { source: string, target: string };
type Result = {
    pair: string, preview: string, data: Blob,
    review?: { path: string, original: string, translation: string }[]
};
const documents = [".txt", ".srt", ".vtt", ".docx", ".epub"];

export default function LocalDocument({ source, target }: Props) {
    const [file, setFile] = useState<File>();
    const [book, setBook] = useState<ReturnType<typeof epubPlan>>();
    const [chapter, setChapter] = useState("");
    const [resume, setResume] = useState("");
    const [fallback, setFallback] = useState(0);
    const [word, setWord] = useState<DocumentPlan>();
    const [text, setText] = useState("");
    const [result, setResult] = useState<Result>();
    const [error, setError] = useState("");
    const [busy, setBusy] = useState("");
    const [progress, setProgress] = useState<number>();
    const active = useRef<AbortController>();
    const engine = "libretranslate";
    const pair = engine + ":" + source + ":" + target;
    const translation = result?.pair === pair ? result : undefined;
    const name = file?.name.replace(/\.[^.]+$/, "") || "document";
    const format = file?.name.split(".").pop()?.toLowerCase() || "txt";

    useEffect(() => () => active.current?.abort(), [pair]);

    async function run(label: string, action: (signal: AbortSignal) => Promise<void>) {
        const job = new AbortController();
        active.current = job;
        setBusy(label);
        setError("");
        setProgress(undefined);
        const timeout = book ? undefined : setTimeout(() => job.abort(), 600000);
        try {
            await action(job.signal);
        } catch (e) {
            setError(job.signal.aborted ? "Traitement annulé ou délai dépassé." :
                e instanceof Error ? e.message : "Traitement impossible.");
        } finally {
            clearTimeout(timeout);
            active.current = undefined;
            setBusy("");
        }
    }

    async function select(input: File | undefined, signal: AbortSignal) {
        setText("");
        setResult(undefined);
        setFile(undefined);
        setWord(undefined);
        setBook(undefined);
        setResume("");
        setChapter("");
        if (!input) return;
        const ext = "." + input.name.split(".").pop()?.toLowerCase();
        if (!documents.includes(ext) || !input.size || input.size > (ext === ".epub" ? 64 : 16) * 1024 * 1024)
            throw new Error("Format invalide, fichier vide ou trop volumineux.");
        {
            const bytes = new Uint8Array(await input.arrayBuffer());
            signal.throwIfAborted();
            if (ext === ".epub") {
                try {
                    const plan = epubPlan(bytes);
                    setBook(plan);
                    setText(plan.original);
                } catch (error) {
                    if (error instanceof Error && error.message.startsWith("EPUB")) throw error;
                    throw new Error("Archive EPUB illisible ou endommagée.");
                }
            } else if (ext === ".docx") {
                try {
                    const plan = wordPlan(bytes);
                    setWord(plan);
                    setText(plan.original);
                } catch {
                    throw new Error("DOCX endommagé, trop volumineux ou sans texte exploitable.");
                }
            } else {
                let content: string;
                try {
                    content = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
                } catch {
                    throw new Error("Encodage invalide. Enregistrez le fichier en UTF-8.");
                }
                textPlan(content, ext.slice(1));
                setText(content);
            }
        }
        setFile(input);
    }

    async function translate(value: string, signal: AbortSignal) {
        setBusy("Traduction");
        setResult(undefined);
        if (book) {
            const from = source === "auto" && ["en", "fr"].includes(book.source) ? book.source : source;
            if (from === target) throw new Error("Choisissez une langue cible différente de celle du livre.");
            setResume(pair);
            const output = await book.translate(from, target, async (part, context) => {
                const timer = setTimeout(() => active.current?.abort(), 120000);
                try {
                    const data = await post("/api/local", JSON.stringify({ text: part, engine, context, source: from, target }), "application/json", signal);
                    return data.translation;
                } finally { clearTimeout(timer); }
            }, (done, total, path) => {
                setChapter(done + " / " + total + " · " + (path || "Vérification de l’archive"));
                setProgress(Math.floor(done * 100 / total));
            }, signal, engine);
            signal.throwIfAborted();
            setFallback(output.fallback);
            setResult({ pair, ...output });
            setResume("");
            return;
        }
        const output = await translatePlan(word || textPlan(value, format), async part => {
            const data = await post("/api/local", JSON.stringify({ text: part, engine, source, target }), "application/json", signal);
            return data.translation;
        }, (done, total) => setProgress(Math.floor(done * 100 / (total || 1))));
        signal.throwIfAborted();
        setResult({ pair, ...output });
    }

    return <VStack w="full" align="stretch" spacing={4}>
        <Text fontSize="sm">{"EPUB · 64 Mio maximum | TXT, SRT, VTT en UTF-8 ou DOCX · 16 Mio maximum"}</Text>
        <Input aria-label="Fichier texte" type="file" p={1}
            accept={documents.join(",")} isDisabled={!!busy}
            onChange={event => {
                const input = event.target.files?.[0];
                run("Lecture", signal => select(input, signal));
            }} />
        {book && <VStack align="stretch" spacing={1}>
            <Text fontWeight="bold">{book.title || file?.name}</Text>
            <Text fontSize="sm">{book.chapters} documents dans l’ordre de lecture · {book.total} passages · Langue du livre : {book.source || "inconnue"}</Text>
            <Text fontSize="sm">Aperçu limité aux premiers passages. Les balises, styles et illustrations sont conservés dans le fichier exporté.</Text>
            <details>
                <summary>Découpage du livre par section</summary>
                {book.outline.map(item => <Text key={item.path} fontSize="sm" overflowWrap="anywhere">
                    {item.path} · {item.count} passages</Text>)}
            </details>
            {book.fixed && <Text fontSize="sm">Mise en page fixe. Une traduction plus longue peut dépasser les cadres d’origine.</Text>}
            {translation && <Text role="status">EPUB prêt · {fallback === 0 ? "Aucune traduction par fragments" :
                fallback === 1 ? "1 passage formaté traduit par fragments" : fallback + " passages formatés traduits par fragments"}.</Text>}
            {!!translation?.review?.length && <details>
                <summary>Passages à relire ({translation.review.length})</summary>
                <VStack align="stretch" maxH="18rem" overflowY="auto" spacing={3}>
                    {translation.review.map((item, index) => <div key={index}>
                        <Text fontWeight="bold" fontSize="sm" overflowWrap="anywhere">{item.path}</Text>
                        <Text fontSize="sm">{item.original}</Text>
                        <Text>{item.translation}</Text>
                    </div>)}
                </VStack>
            </details>}
            {!busy && resume === pair && <Text fontSize="sm">Reprise disponible tant que ce livre reste ouvert dans cet onglet.</Text>}
        </VStack>}
        {word && <Text fontSize="sm">Aperçu des fragments de texte. La mise en page est conservée dans le DOCX exporté.</Text>}
        <Stack direction={["column", null, "row"]}>
            <Textarea aria-label="Original" placeholder={"Texte du fichier"}
                minH="14rem" value={text} readOnly={!!word || !!book} isDisabled={!!busy} onChange={event => {
                    setText(event.target.value);
                    setResult(undefined);
                }} />
            <Textarea aria-label="Traduction locale" placeholder="Traduction" minH="14rem" value={translation?.preview || ""} readOnly />
        </Stack>
        <Stack direction={["column", null, "row"]}>
            <Button colorScheme="lingva" isDisabled={!!busy || !text.trim()}
                onClick={() => run("Traduction", signal => translate(text, signal))}>{book && resume === pair ? "Reprendre" : "Traduire"}</Button>
            {busy && <Button onClick={() => active.current?.abort()}>Annuler</Button>}
            {translation && <Button onClick={() => download(name + "." + target + "." + format, translation.data)}>Exporter la traduction</Button>}
        </Stack>
        {busy && <>
            {book && chapter && <Text fontSize="sm" overflowWrap="anywhere">{chapter}</Text>}
            <Progress aria-label={busy} value={progress} isIndeterminate={progress === undefined} />
            <Text role="status">{busy} {progress === undefined ? "en cours…" : progress + " %"}</Text>
        </>}
        {error && <Text role="alert">{error}</Text>}
    </VStack>;
}
