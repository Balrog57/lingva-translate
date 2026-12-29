const withPWA = require("next-pwa");

module.exports = withPWA({
    env: { LT_CHAR_LIMIT: process.env.LT_CHAR_LIMIT || "-1", LINGVA_DOCUMENT_MIB: process.env.LINGVA_DOCUMENT_MIB || "20" },
    swcMinify: true,
    pwa: {
        dest: "public"
    },
    async headers() {
        return [
            {
                source: "/(.*)",
                headers: [
                    {
                        key: "Permissions-Policy",
                        value: "interest-cohort=()"
                    }
                ]
            }
        ]
    }
});
