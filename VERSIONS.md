# Versions

## 0.4.0-integration.1 (integration branch, unreleased)

- Integrate Lingva Translate PRs #1–#7 and Lingva Scraper PR #1 on isolated integration branches.
- Restore the legacy Google provider through the shared scraper package, preserve official Google Cloud and independent audio/dictionary modes, and use POST for interactive translations.
- Add document, EPUB, Whisper and LLM support, with corrections for shared language detection, Word formatting, protected Argos resources and offline mode.
- Bundle `vendor/lingva-scraper-1.4.0-integration.1.tgz` (SHA-256 `da9cbd1cf355126b8fd4e41bbd0a8706e6501fdbae2b0c74e7e08a58de0e45`).
- The integration workflow publishes only `ghcr.io/thana-teros/lingva-translate:integration-balrog57` when its tests pass. The published 0.3.3 image is retained under its original tag and digest below.

## 0.3.3

- Update the application footer with the 2026 Thana-Teros fork credit, preserving the original 2021 author credit and license link.
- Retain the exact previously published `0.3.2` image under its original version tag and recorded digest below.

Published image: `ghcr.io/thana-teros/lingva-translate:0.3.3` (also `latest`). Verified public registry digest: `sha256:6e25c3262a86e139c6807b1baab8de545369ce31134043b8be43a7fefa828bde`.

[GitHub Actions run 51974269477](https://github.com/Thana-Teros/lingva-translate/actions/runs/51974269477) passed all tests and published the image.

## 0.3.2

- Add the local TinyLD consensus for unambiguous short phrases through Lingva Scraper 1.3.2 and retain native detection for other cases.
- Render available dictionary data on the server as well as in the hydrated interface.
- The 0.3.1 container passed model repair but was withheld by the exact short-French-phrase regression test. The last published image before 0.3.2 remains 0.2.2, preserved by tag and digest below.

Published image: `ghcr.io/thana-teros/lingva-translate:0.3.2` (also `latest`). Verified public registry digest: `sha256:dfbc61e75e112ca0247a9e573b4757144247558fa547bf2c8ae0afd3d7377868`.

[GitHub Actions run 51973316719](https://github.com/Thana-Teros/lingva-translate/actions/runs/51973316719) passed the root-owned incomplete volume recovery, 16 UI tests, French auto-detection and explicit translation of `je t'aime` to `i love you`, a decodable French MP3, a real local dictionary index, the live Wiktionary mode, REST/GraphQL/UI checks and public image push. The local integration test uses the compact English dictionary; the full French dictionary is prepared independently at runtime when configured.

## 0.3.1

- Repair incomplete existing translation model volumes at every startup, prioritize French-English models, and refuse to start without configured language support.
- Check the actual available language set and flag zero-confidence auto-detection; verify `je t'aime` translates into English with both detection and explicit French.
- Use Lingva Scraper 1.3.1 and validate dictionary/audio functionality with both modes in Docker.
- The 0.3.0 image was not published because its audio decoding smoke test failed. The last published prior image 0.2.2 remains preserved at its version tag and digest below.

## 0.3.0

- Restore locally generated speech and make dictionary entries visible in the UI and REST/GraphQL APIs.
- Provide local and live Wiktionary dictionary modes, independent of the translation provider; local indexes install in the background and persist in the existing volume.
- Update the vendored scraper to 1.3.0. The exact previously published 0.2.2 image is preserved under its original tag and digest below.

## 0.2.2

- Restore the LibreTranslate home directory after dropping root privileges, so Argos uses the prepared model volume instead of the service account's `/nonexistent` home.
- The 0.2.1 container was not published because the mounted-volume test caught this startup error. The last published exact image is 0.2.0, retained under its original version tag and digest.

Published image: `ghcr.io/thana-teros/lingva-translate:0.2.2`, verified digest `sha256:7250bedee54817037970ee0fff3f7780809d7ea79cbefbb7c13425d89c92469a`. [GitHub Actions run 51970360194](https://github.com/Thana-Teros/lingva-translate/actions/runs/51970360194) passed the root-owned volume, unprivileged process, real translation, and publication tests.

## 0.2.1

- Repair ownership of the dedicated LibreTranslate model volume at container startup and drop privileges before starting the application and translation engine.
- Test a root-owned named volume and verify that the application runs as an unprivileged user.
- The exact prior image remains archived under `ghcr.io/thana-teros/lingva-translate:0.2.0` with its recorded digest below.

## 0.2.0 (initial fork release)

- Use Lingva Scraper 1.2.0 with LibreTranslate and Google Cloud Translation Basic, selected by Docker environment variable.
- Keep the Compose and Docker Run deployment method and the existing port and environment settings.
- Report provider errors and show the actual installed LibreTranslate languages.
- Build and smoke-test the Docker image through GitHub Actions before publishing to GHCR.

Published image: `ghcr.io/thana-teros/lingva-translate:0.2.0` (also `latest` at publication).

Manifest digest: `sha256:f82ae3a27d967c1f577e5653553515e8de07c6f85ed9dfd60b3e067600269f8c` (Linux amd64 image plus build provenance). Both tags were verified through the public registry.

[GitHub Actions run 51967083176, attempt 2](https://github.com/Thana-Teros/lingva-translate/actions/runs/51967083176/attempts/2) passed the image build, 15 UI unit tests, actual LibreTranslate translations through the REST API, GraphQL and the rendered UI, and the image push. The Google Cloud provider passed simulated API regression tests; a real Google Cloud key was not available to test live translation.

The upstream 0.1.0 application had no Git version tag or release in the original repository. This fork did not replace any previously published fork image. The upstream source baseline is commit `0190ea5`; the exact prior deployed Docker image was not available locally for archiving.
