import { extendTheme } from "@chakra-ui/react";
import { mode, StyleFunctionProps } from "@chakra-ui/theme-tools";

const forceDefaultTheme = process.env["NEXT_PUBLIC_FORCE_DEFAULT_THEME"];

export default extendTheme({
    styles: {
        global: {
            "html, body, #__next": {
                height: "100%"
            },
            "button:focus-visible, a:focus-visible, textarea:focus-visible, select:focus-visible": {
                outline: "3px solid", outlineColor: "lingva.400", outlineOffset: "3px"
            },
            "textarea": { lineHeight: "1.6", overflowWrap: "anywhere" },
            "[role=alert]": { overflowWrap: "anywhere", fontWeight: "medium" },
            ".chakra-button": { whiteSpace: "normal", minHeight: "2.25rem", height: "auto" },
            ".chakra-form__label": { fontWeight: "semibold" },
            ".chakra-stack": { minWidth: 0 },
            ".chakra-ui-dark .chakra-textarea": { borderColor: "whiteAlpha.500" },
            "#__next": {
                isolation: "isolate"
            }
        }
    },
    colors: {
        lingva: {
            50: "#e7f5ed",
            100: "#bde3cb",
            200: "#92d1ab",
            300: "#64c08a",
            400: "#3cb372",
            500: "#00a659",
            600: "#009750",
            700: "#008544",
            800: "#007439",
            900: "#005525"
        }
    },
    config: {
        initialColorMode: forceDefaultTheme === "light" || forceDefaultTheme === "dark" ? forceDefaultTheme : "system"
    },
    components: {
        Button: { baseStyle: { borderRadius: "md", fontWeight: "semibold" } },
        Tooltip: { baseStyle: { borderRadius: "md", px: 3, py: 2, maxW: "min(22rem, 90vw)" } },
        Progress: { baseStyle: { track: { borderRadius: "full" } } },
        Select: {
            variants: {
                flushed: (props: StyleFunctionProps) => ({
                    field: {
                        borderColor: mode("lingva.500", "lingva.200")(props)
                    }
                })
            }
        }
    }
});
