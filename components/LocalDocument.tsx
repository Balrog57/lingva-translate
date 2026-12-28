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
};
const documents = [".txt", ".srt", ".vtt", ".docx"];

export default function LocalDocument({ source, target }: Props) {
    const [file, setFile] = useState<File>();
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
        const timeout = setTimeout(() => job.abort(), 600000);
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
        if (!input) return;
        const ext = "." + input.name.split(".").pop()?.toLowerCase();
        if (!documents.includes(ext) || !input.size || input.size > 16 * 1024 * 1024)
            throw new Error("Format invalide, fichier vide ou trop volumineux.");
        {
            const bytes = new Uint8Array(await input.arrayBuffer());
            signal.throwIfAborted();
            if (ext === ".docx") {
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
        const output = await translatePlan(word || textPlan(value, format), async part => {
            const data = await post("/api/local", JSON.stringify({ text: part, engine, source, target }), "application/json", signal);
            return data.translation;
        }, (done, total) => setProgress(Math.floor(done * 100 / (total || 1))));
        signal.throwIfAborted();
        setResult({ pair, ...output });
    }

    return <VStack w="full" align="stretch" spacing={4}>
        <Text fontSize="sm">{"TXT, SRT, VTT en UTF-8 ou DOCX · 16 Mio maximum"}</Text>
        <Input aria-label="Fichier texte" type="file" p={1}
            accept={documents.join(",")} isDisabled={!!busy}
            onChange={event => {
                const input = event.target.files?.[0];
                run("Lecture", signal => select(input, signal));
            }} />
        {word && <Text fontSize="sm">Aperçu des fragments de texte. La mise en page est conservée dans le DOCX exporté.</Text>}
        <Stack direction={["column", null, "row"]}>
            <Textarea aria-label="Original" placeholder={"Texte du fichier"}
                minH="14rem" value={text} readOnly={!!word} isDisabled={!!busy} onChange={event => {
                    setText(event.target.value);
                    setResult(undefined);
                }} />
            <Textarea aria-label="Traduction locale" placeholder="Traduction" minH="14rem" value={translation?.preview || ""} readOnly />
        </Stack>
        <Stack direction={["column", null, "row"]}>
            <Button colorScheme="lingva" isDisabled={!!busy || !text.trim()}
                onClick={() => run("Traduction", signal => translate(text, signal))}>Traduire</Button>
            {busy && <Button onClick={() => active.current?.abort()}>Annuler</Button>}
            {translation && <Button onClick={() => download(name + "." + target + "." + format, translation.data)}>Exporter la traduction</Button>}
        </Stack>
        {busy && <>
            <Progress aria-label={busy} value={progress} isIndeterminate={progress === undefined} />
            <Text role="status">{busy} {progress === undefined ? "en cours…" : progress + " %"}</Text>
        </>}
        {error && <Text role="alert">{error}</Text>}
    </VStack>;
}
