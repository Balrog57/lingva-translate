#!/bin/bash
set -euo pipefail

engine_pid=""
app_pid=""
cleanup() {
    if [[ -n "$app_pid" ]]; then kill "$app_pid" 2>/dev/null || true; fi
    if [[ -n "$engine_pid" ]]; then kill "$engine_pid" 2>/dev/null || true; fi
    wait || true
}
trap cleanup EXIT
trap 'exit 143' TERM INT

export NEXT_PUBLIC_SITE_DOMAIN="${site_domain:-${NEXT_PUBLIC_SITE_DOMAIN:-}}"
export NEXT_PUBLIC_FORCE_DEFAULT_THEME="${force_default_theme:-${NEXT_PUBLIC_FORCE_DEFAULT_THEME:-}}"
export NEXT_PUBLIC_DEFAULT_SOURCE_LANG="${default_source_lang:-${NEXT_PUBLIC_DEFAULT_SOURCE_LANG:-}}"
export NEXT_PUBLIC_DEFAULT_TARGET_LANG="${default_target_lang:-${NEXT_PUBLIC_DEFAULT_TARGET_LANG:-}}"

case "$LINGVA_TRANSLATION_PROVIDER" in
    libretranslate)
        if [[ -z "${LINGVA_LIBRETRANSLATE_URL:-}" ]]; then
            # Use a private loopback address; only the Lingva port is publicly served.
            export LT_HOST=127.0.0.2 LT_PORT=5000 LT_THREADS="${LT_THREADS:-1}"
            export LINGVA_LIBRETRANSLATE_URL="http://127.0.0.2:5000"
            export NO_PROXY="${NO_PROXY:+$NO_PROXY,}127.0.0.2,127.0.0.1,localhost"
            /app/scripts/entrypoint.sh &
            engine_pid=$!
            echo "Waiting for local LibreTranslate (initial model downloads can take time)..."
            deadline=$((SECONDS + ${LIBRETRANSLATE_STARTUP_TIMEOUT:-3600}))
            until curl --noproxy '*' -fsS --max-time 3 "$LINGVA_LIBRETRANSLATE_URL/languages" >/dev/null; do
                if ! kill -0 "$engine_pid" 2>/dev/null || (( SECONDS >= deadline )); then
                    echo "Local LibreTranslate failed to become ready" >&2
                    exit 1
                fi
                sleep 5
            done
        fi
        ;;
    google-cloud)
        if [[ -z "${LINGVA_GOOGLE_API_KEY:-}" ]]; then
            echo "Google Cloud Translation requires LINGVA_GOOGLE_API_KEY" >&2
            exit 1
        fi
        ;;
    google-scraper) ;;
    *) echo "Unknown LINGVA_TRANSLATION_PROVIDER" >&2; exit 1 ;;
esac

cd /opt/lingva
node node_modules/next/dist/bin/next build
node node_modules/next/dist/bin/next start --port "${PORT:-3000}" &
app_pid=$!
if [[ -n "$engine_pid" ]]; then
    wait -n "$app_pid" "$engine_pid"
else
    wait "$app_pid"
fi
