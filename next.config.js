const withPWA = require("next-pwa")({
    dest: "public",
    disable: process.env.NODE_ENV !== "production",
    runtimeCaching: [
        { urlPattern: /\/api\//, handler: "NetworkOnly" },
        ...require("next-pwa/cache")
    ]
});

module.exports = withPWA({
    ...(process.env.NODE_ENV === "test" ? {
        transpilePackages: ["css-what", "domutils-core", "domhandler", "domelementtype", "dom-serializer", "entities", "parse5"]
    } : {}),
    env: {
        LT_CHAR_LIMIT: process.env.LT_CHAR_LIMIT || "-1",
        LINGVA_AUDIO_MINUTES: process.env.LINGVA_AUDIO_MINUTES || "5",
        LINGVA_AUDIO_MIB: process.env.LINGVA_AUDIO_MIB || process.env.LINGVA_DOCUMENT_MIB || "20",
        LINGVA_DOCUMENT_MIB: process.env.LINGVA_DOCUMENT_MIB || "20"
    },
    ...(process.env.LINGVA_BUILD_CPUS ? { experimental: { cpus: Number(process.env.LINGVA_BUILD_CPUS) } } : {}),
    async headers() {
        return [
            {
                source: "/(.*)",
                headers: [
                    { key: "X-Content-Type-Options", value: "nosniff" },
                    { key: "Referrer-Policy", value: "no-referrer" },
                    { key: "Content-Security-Policy", value: "base-uri 'self'; object-src 'none'; frame-ancestors 'self'" },
                    {
                        key: "Permissions-Policy",
                        value: "camera=(), geolocation=(), microphone=(self)"
                    }
                ]
            }
        ]
    }
});
