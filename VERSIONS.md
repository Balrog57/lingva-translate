# Versions

## 0.2.0 (initial fork release)

- Use Lingva Scraper 1.2.0 with LibreTranslate and Google Cloud Translation Basic, selected by Docker environment variable.
- Keep the Compose and Docker Run deployment method and the existing port and environment settings.
- Report provider errors and show the actual installed LibreTranslate languages.
- Build and smoke-test the Docker image through GitHub Actions before publishing to GHCR.

The upstream 0.1.0 application had no Git version tag or release in the original repository. This fork did not replace any previously published fork image. The upstream source baseline is commit `0190ea5`; the exact prior deployed Docker image was not available locally for archiving.
