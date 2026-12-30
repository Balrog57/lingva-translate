import { admit } from "@utils/admission";
import { ApolloServer, HeaderMap } from "@apollo/server";
import type { IResolvers } from "@graphql-tools/utils";
import { GraphQLError } from "graphql";
import { NextApiHandler } from "next";
import NextCors from "nextjs-cors";
import {

    TranslationProviderError,
    replaceExceptedCode,
    isValidCode,
    LanguageType,
    languageList,
    LangCode
} from "lingva-scraper";
import { getPronunciationAudio } from "@utils/speech";
import { defaultLanguages as getAvailableLanguages, defaultTranslation as getEnrichedTranslation } from "@utils/defaultTranslation";

export const typeDefs = `
    enum LangType {
        SOURCE,
        TARGET
    }
    type Query {
        translation(source: String="auto" target: String="en" query: String!): Translation!
        audio(lang: String! query: String!): AudioEntry!
        languages(type: LangType): [Language]!
    }
    type Translation {
        source: SourceEntry!
        target: TargetEntry!
    }
    type SourceEntry {
        lang: Language!
        text: String!
        audio: [Int]!
        detected: Language
        typo: String
        pronunciation: String
        definitions: [DefinitionsGroup]
        examples: [String]
        similar: [String]
        dictionary: DictionarySource
    }
    type TargetEntry {
        lang: Language!
        text: String!
        audio: [Int]!
        pronunciation: String
        extraTranslations: [ExtraTranslationsGroup]
    }
    type AudioEntry {
        lang: Language!
        text: String!
        audio: [Int]!
    }
    type Language {
        code: String!
        name: String!
    }
    type DefinitionsGroup {
        type: String!
        list: [DefinitionList]!
    }
    type DictionarySource {
        provider: String!
        source: String!
        license: String!
        language: String!
    }
    type DefinitionList {
        definition: String!
        example: String!
        field: String
        synonyms: [String]
    }
    type ExtraTranslationsGroup {
        type: String!
        list: [ExtraTranslationList]!
    }
    type ExtraTranslationList {
        word: String!
        article: String
        frequency: Int!
        meanings: [String]
    }
`;

export const resolvers: IResolvers<any, Record<string, never>> = {
    Query: {
        async translation(_, args) {
            const { source, target, query } = args;

            if (!isValidCode(source, LanguageType.SOURCE) || !isValidCode(target, LanguageType.TARGET))
                throw new GraphQLError("Invalid language code", { extensions: { code: "BAD_USER_INPUT" } });

            const { translation, info } = await getEnrichedTranslation(source, target, query).catch(error => {
                throw new GraphQLError(error instanceof TranslationProviderError ? error.message : "An error occurred while retrieving the translation");
            });
            return {
                source: {
                    lang: {
                        code: source
                    },
                    text: query,
                    detected: info?.detectedSource && {
                        code: info.detectedSource
                    },
                    typo: info?.typo,
                    pronunciation: info?.pronunciation.query,
                    definitions: info?.definitions,
                    examples: info?.examples,
                    similar: info?.similar,
                    dictionary: info?.dictionary
                },
                target: {
                    lang: {
                        code: target
                    },
                    text: translation,
                    pronunciation: info?.pronunciation.translation,
                    extraTranslations: info?.extraTranslations
                }
            };
        },
        audio(_, args) {
            const { lang, query } = args;

            if (!isValidCode(lang))
                throw new GraphQLError("Invalid language code", { extensions: { code: "BAD_USER_INPUT" } });

            return {
                lang: {
                    code: lang
                },
                text: query
            };
        },
        async languages(_, args) {
            const { type } = args;
            const lowerType = type?.toLocaleLowerCase() as typeof LanguageType[keyof typeof LanguageType] | undefined;
            const availableLanguages = await getAvailableLanguages();
            const langEntries = Object.entries(availableLanguages[lowerType ?? "all"]);
            return langEntries.map(([code, name]) => ({ code, name }));
        }
    },
    ...(["SourceEntry", "TargetEntry", "AudioEntry"].reduce((acc, key) => ({
        ...acc,
        [key]: {
            async audio(parent) {
                const { lang, text } = parent;
                const code = lang.code === "auto" && parent.detected?.code ? parent.detected.code : lang.code;
                if (code === "auto") throw new GraphQLError("Source language could not be detected for audio");
                const parsedLang = replaceExceptedCode(LanguageType.TARGET, code);
                const audio = await getPronunciationAudio(parsedLang, text);
                if (!audio)
                    throw new GraphQLError("An error occurred while retrieving the audio");
                return audio;
            }
        }
    }), {} as IResolvers)),
    Language: {
        name(parent) {
            const { code, name } = parent;
            return name || languageList.all[code as LangCode];
        }
    }
};

const server = new ApolloServer<Record<string, never>>({
    typeDefs, resolvers, allowBatchedHttpRequests: true,
    includeStacktraceInErrorResponses: false
});
const ready = server.start();

const handler: NextApiHandler = async (req, res) => {
    if (!admit(req, res)) return;
    await NextCors(req, res, { methods: ["GET", "POST"], origin: "*" });
    if (req.method === "OPTIONS") return res.end();
    await ready;
    const headers = new HeaderMap();
    for (const [name, value] of Object.entries(req.headers))
        if (value !== undefined) headers.set(name, Array.isArray(value) ? value.join(", ") : value);
    // Preserve public, read-only GET queries for plain HTTP clients and same-origin links.
    // Keep Apollo's preflight checks for cross-site browser requests.
    const site = req.headers["sec-fetch-site"];
    if (req.method === "GET" && !req.headers.origin && !req.headers.cookie && !req.headers.authorization &&
        (!site || site === "same-origin" || site === "none"))
        headers.set("apollo-require-preflight", "true");
    const result = await server.executeHTTPGraphQLRequest({
        httpGraphQLRequest: {
            method: req.method || "GET", headers, body: req.body,
            search: new URL(req.url || "/", "http://localhost").search
        },
        context: async () => ({})
    });
    for (const [key, value] of result.headers) res.setHeader(key, value);
    res.status(result.status ?? 200);
    if (result.body.kind === "complete") return res.end(result.body.string);
    for await (const chunk of result.body.asyncIterator) res.write(chunk);
    res.end();
};

export default handler;
