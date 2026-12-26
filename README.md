# Lingva Translate

<img src="public/logo.svg" width="128" align="right">

[![Travis Build](https://travis-ci.com/thedaviddelta/lingva-translate.svg?branch=main)](https://travis-ci.com/thedaviddelta/lingva-translate)
[![Vercel Status](https://img.shields.io/github/deployments/thedaviddelta/lingva-translate/Production?label=vercel&logo=vercel&color=f5f5f5)](https://lingva.ml/)
[![Cypress Tests](https://img.shields.io/endpoint?url=https://dashboard.cypress.io/badge/simple/qgjdyd&style=flat&logo=cypress)](https://dashboard.cypress.io/projects/qgjdyd/runs)
[![License](https://img.shields.io/github/license/thedaviddelta/lingva-translate)](./LICENSE)
[![Awesome Humane Tech](https://raw.githubusercontent.com/humanetech-community/awesome-humane-tech/main/humane-tech-badge.svg?sanitize=true)](https://github.com/humanetech-community/awesome-humane-tech)
[<img src="https://www.datocms-assets.com/31049/1618983297-powered-by-vercel.svg" alt="Powered by Vercel" height="20">](https://vercel.com?utm_source=lingva-team&utm_campaign=oss)

Alternative front-end for Google Translate, serving as a Free and Open Source translator with over a hundred languages available


## How does it work?

Inspired by projects like [NewPipe](https://github.com/TeamNewPipe/NewPipe), [Nitter](https://github.com/zedeus/nitter), [Invidious](https://github.com/iv-org/invidious) or [Bibliogram](https://git.sr.ht/~cadence/bibliogram), *Lingva* scrapes through Google Translate and retrieves the translation without directly accessing any Google-related service, preventing them from tracking.

For this purpose, *Lingva* is built, among others, with the following Open Source resources:

+ [Lingva Scraper](https://github.com/thedaviddelta/lingva-scraper), a Google Translate scraper built and maintained specifically for this project, which obtains all kind of information from this platform.
+ [TypeScript](https://www.typescriptlang.org/), the JavaScript superset, as the language.
+ [React](https://reactjs.org/) as the main front-end framework.
+ [Next.js](https://nextjs.org/) as the complementary React framework, that provides Server-Side Rendering, Static Site Generation or serverless API endpoints.
+ [ChakraUI](https://chakra-ui.com/) for the in-component styling.
+ [Jest](https://jestjs.io/), [Testing Library](https://testing-library.com/) & [Cypress](https://www.cypress.io/) for unit, integration & E2E testing.
+ [Apollo Server](https://www.apollographql.com/docs/apollo-server/) for handling the GraphQL endpoint.
+ [Inkscape](https://inkscape.org/) for designing both the logo and the banner.


## Deployment

### Translation providers in this fork

The original anonymous Google Translate endpoint can return HTTP 429 or CAPTCHA pages. This fork supports two independent providers through `LINGVA_TRANSLATION_PROVIDER`. The same Lingva interface and REST/GraphQL translation endpoints are used with either provider.

| Variable | Value / purpose |
| --- | --- |
| `LINGVA_TRANSLATION_PROVIDER` | `libretranslate` (default Docker mode), `google-cloud`, or `google-scraper` (legacy, may be rate limited) |
| `LINGVA_GOOGLE_API_KEY` | Required for `google-cloud`. Enable [Cloud Translation Basic](https://cloud.google.com/translate/docs/setup) for the Google Cloud project and restrict the key to the Translation API. Keep it server-side. |
| `LT_LOAD_ONLY` | Optional comma-separated LibreTranslate model languages such as `en,fr,de,es`. Leave unset to install every available model automatically, prioritizing both French-English directions and configured default languages. Missing models in existing volumes are retried at startup. |
| `LINGVA_LIBRETRANSLATE_URL` | Optional external self-hosted LibreTranslate base URL. If unset, Docker runs its integrated engine on a private loopback address. |
| `LINGVA_LIBRETRANSLATE_API_KEY` | Optional authentication key for an external LibreTranslate service. |
| `LINGVA_AUDIO_MODE` | `local` (default) uses eSpeak NG to synthesize speech offline; `legacy` selects the old Google speech scraper, and `off` disables speech. |
| `LINGVA_DICTIONARY_MODE` | `local` (default Docker mode) reads offline dictionary indexes; `wiktionary` looks up short terms on English Wiktionary; `off` disables dictionary lookup. |
| `LINGVA_DICTIONARY_LANGUAGES` | Comma-separated local dictionary languages. Default `en,fr`; also supports `cs,de,el,es,id,it,ja,ko,ms,nl,pl,pt,ru,th,tr,vi,zh`. |
| `LINGVA_DICTIONARY_DIR` | Directory for persistent local dictionary indexes. Default `/home/libretranslate/.local/share/lingva-dictionaries`. |

LibreTranslate translates locally without an API key or a per-request bill. Initial model downloads may be large and take a long time. Use a model volume to preserve them when replacing the container. Only installed languages are shown in the language selector. Google Cloud runs remotely and requires no local models; its [pricing and quotas](https://cloud.google.com/translate/pricing) apply. No automatic translation provider fallback is performed, so a local translation cannot silently be sent to a remote API.

Audio is generated locally with [eSpeak NG](https://github.com/espeak-ng/espeak-ng) and compressed to MP3 where available. Pronunciation quality and available voices depend on the installed eSpeak NG version. Dictionary entries populate the UI, REST and GraphQL with definitions, examples, synonyms, pronunciation and alternative translations when supplied by the source. Local dictionaries are prepared in the background from [Kaikki/Wiktextract](https://kaikki.org/dictionary/rawdata.html); English uses the compact Simple English edition, while other languages use their corresponding Wiktionary edition. The French dictionary download is approximately 700 MB compressed, and other editions vary. Keep the model/dictionary volume across updates. The online mode queries English Wiktionary for short terms, provides English glosses for many source languages, and requires internet access. Neither dictionary mode uses a paid translation API for definitions. Dictionary data is attributed at the entry level and remains under its original license. Frequency `0` indicates that the source does not provide a frequency measurement.

As *Lingva* is a [Next.js](https://nextjs.org/) project you can deploy your own instance anywhere Next is supported.

The only requirement is to set an environment variable called `NEXT_PUBLIC_SITE_DOMAIN` with the domain you're deploying the instance under. This is used for the canonical URL and the meta tags.

Optionally, there are other environment variables available:
+ `NEXT_PUBLIC_FORCE_DEFAULT_THEME`: Force a certain theme over the system preference set by the user. The accepted values are `light` and `dark`.
+ `NEXT_PUBLIC_DEFAULT_SOURCE_LANG`: Set an initial *source* language instead of the default `auto`.
+ `NEXT_PUBLIC_DEFAULT_TARGET_LANG`: Set an initial *target* language instead of the default `en`.

### Docker

The fork's Docker image is distributed through [GitHub Container Registry](https://github.com/users/Thana-Teros/packages/container/package/lingva-translate). The single-container deployment, port 3000, and existing configuration variables remain available. LibreTranslate starts internally only in local mode. Pin `ghcr.io/thana-teros/lingva-translate:0.3.3` for this version; `latest` tracks releases. The first startup with all models may take substantial time; the logs show missing model downloads and language readiness. A partially populated volume is repaired, and Lingva does not start if the configured essential languages are unavailable. Short unambiguous phrases are additionally checked with a local language detector.

#### Docker Compose:

```
version: '3'

services:

  lingva:
    container_name: lingva
    image: ghcr.io/thana-teros/lingva-translate:latest
    restart: unless-stopped
    environment:
      - site_domain=lingva.ml
      - force_default_theme=light
      - default_source_lang=auto
      - default_target_lang=en
      - LINGVA_TRANSLATION_PROVIDER=libretranslate
      - LINGVA_AUDIO_MODE=local
      - LINGVA_DICTIONARY_MODE=local
      - LINGVA_DICTIONARY_LANGUAGES=en,fr
    ports:
      - 3000:3000
    volumes:
      - lingva-models:/home/libretranslate/.local

volumes:
  lingva-models:
```

For Google Cloud, change the provider and supply the key in your deployment environment. No LibreTranslate models are downloaded in this mode; retaining the volume is useful for the local dictionary indexes.

```yaml
    environment:
      - site_domain=lingva.ml
      - force_default_theme=light
      - default_source_lang=auto
      - default_target_lang=en
      - LINGVA_TRANSLATION_PROVIDER=google-cloud
      - LINGVA_GOOGLE_API_KEY=${LINGVA_GOOGLE_API_KEY}
      - LINGVA_AUDIO_MODE=local
      - LINGVA_DICTIONARY_MODE=wiktionary
```

#### Docker Run

```bash
docker run -p 3000:3000 -e site_domain=lingva.ml -e force_default_theme=light -e default_source_lang=auto -e default_target_lang=en -e LINGVA_TRANSLATION_PROVIDER=libretranslate -v lingva-models:/home/libretranslate/.local ghcr.io/thana-teros/lingva-translate:latest
```

### Vercel

Another easy way is to use the Next.js creators' own platform, [Vercel](https://vercel.com/), where you can deploy it for free with the following button.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/git/external?repository-url=https%3A%2F%2Fgithub.com%2Fthedaviddelta%2Flingva-translate%2Ftree%2Fmain&env=NEXT_PUBLIC_SITE_DOMAIN&envDescription=Your%20domain&utm_source=lingva-team&utm_campaign=oss)


## Instances

These are the currently known *Lingva* instances. Feel free to make a Pull Request including yours (please remember to add `[skip ci]` to the last commit).

| Domain                                                                      | Hosting                                   | SSL Provider                                                                                    |
|:---------------------------------------------------------------------------:|:-----------------------------------------:|:-----------------------------------------------------------------------------------------------:|
| [lingva.ml](https://lingva.ml/) (Official)                                  | [Vercel](https://vercel.com/)             | [Let's Encrypt](https://www.ssllabs.com/ssltest/analyze.html?d=lingva.ml)                       |
| [translate.igna.wtf](https://translate.igna.wtf/)                           | [Vercel](https://vercel.com/)             | [Let's Encrypt](https://www.ssllabs.com/ssltest/analyze.html?d=translate.igna.wtf)              |
| [translate.plausibility.cloud](https://translate.plausibility.cloud/)       | [Hetzner](https://hetzner.com/)           | [Let's Encrypt](https://www.ssllabs.com/ssltest/analyze.html?d=translate.plausibility.cloud)    |
| [lingva.lunar.icu](https://lingva.lunar.icu/)                               | [Lansol](https://lansol.de/)              | [Cloudflare](https://www.ssllabs.com/ssltest/analyze.html?d=lingva.lunar.icu)                   |
| [translate.projectsegfau.lt](https://translate.projectsegfau.lt/)           | Self-hosted                               | [Let's Encrypt](https://www.ssllabs.com/ssltest/analyze.html?d=translate.projectsegfau.lt)      |
| [translate.dr460nf1r3.org](https://translate.dr460nf1r3.org/)               | [Netcup](https://netcup.eu/)              | [Cloudflare](https://www.ssllabs.com/ssltest/analyze.html?d=translate.dr460nf1r3.org)           |
| [lingva.garudalinux.org](https://lingva.garudalinux.org/)                   | [Hetzner](https://hetzner.com/)           | [Cloudflare](https://www.ssllabs.com/ssltest/analyze.html?d=lingva.garudalinux.org)             |
| [translate.jae.fi](https://translate.jae.fi/)                               | Self-hosted                               | [Let's Encrypt](https://www.ssllabs.com/ssltest/analyze.html?d=translate.jae.fi)                |


## Public APIs

Nearly all the *Lingva* instances should supply a pair of public developer APIs: a RESTful one and a GraphQL one.

*Note: both APIs return the translation audio as a `Uint8Array` (served as `number[]` in JSON and `[Int]` in GraphQL) with the contents of the audio buffer.*

### REST API v1

+ GET `/api/v1/:source/:target/:query`
```typescript
{
    translation: string
    info?: TranslationInfo
}
```

+ GET `/api/v1/audio/:lang/:query`
```typescript
{
    audio: number[]
}
```

+ GET `/api/v1/languages/?:(source|target)`
```typescript
{
    languages: [
        {
            code: string,
            name: string
        }
    ]
}
```

In addition, every endpoint can return an error message with the following structure instead.
```typescript
{
    error: string
}
```

### GraphQL API

+ `/api/graphql`
```graphql
query {
    translation(source: String target: String query: String!) {
        source: {
            lang: {
                code: String!
                name: String!
            }
            text: String!
            audio: [Int]!
            detected: {
                code: String
                name: String
            }
            typo: String
            pronunciation: String
            definitions: {
                type: String
                list: {
                    definition: String
                    example: String
                    field: String
                    synonyms: [String]
                }
            }
            examples: [String]
            similar: [String]
        }
        target: {
            lang: {
                code: String!
                name: String!
            }
            text: String!
            audio: [Int]!
            pronunciation: String
            extraTranslations: {
                type: String
                list: {
                    word: String
                    article: String
                    frequency: Int
                    meanings: [String]
                }
            }
        }
    }
    audio(lang: String! query: String!) {
        lang: {
            code: String!
            name: String!
        }
        text: String!
        audio: [Int]!
    }
    languages(type: SOURCE|TARGET) {
        code: String!
        name: String!
    }
}
```


## Related projects

+ [Lingva Scraper](https://github.com/Thana-Teros/lingva-scraper) - fork of the upstream scraper with support for LibreTranslate and Google Cloud
+ [SimplyTranslate](https://codeberg.org/SimpleWeb/SimplyTranslate-Web) - Very simple translation front-end with multi-engine support
+ [LibreTranslate](https://github.com/LibreTranslate/LibreTranslate) - FOSS translation service that uses the open [Argos](https://github.com/argosopentech/argos-translate) engine
+ [Lentil for Android](https://github.com/yaxarat/lingvaandroid) - Unofficial native client for Android that uses Lingva's public API
+ [Arna Translate](https://github.com/MahanRahmati/translate) - Unofficial cross-platform native client that uses Lingva's public API
+ [Translate-UT](https://github.com/walking-octopus/translate-ut) - Unofficial native client for Ubuntu Touch that uses Lingva's public API


## Contributors

Thanks goes to these wonderful people ([emoji key](https://allcontributors.org/docs/en/emoji-key)):

<!-- ALL-CONTRIBUTORS-LIST:START - Do not remove or modify this section -->
<!-- prettier-ignore-start -->
<!-- markdownlint-disable -->
<table>
  <tr>
    <td align="center"><a href="https://thedaviddelta.com/"><img src="https://avatars.githubusercontent.com/u/6679900?v=4?s=100" width="100px;" alt=""/><br /><sub><b>David</b></sub></a><br /><a href="#a11y-TheDavidDelta" title="Accessibility">️️️️♿️</a> <a href="https://github.com/TheDavidDelta/lingva-translate/commits?author=TheDavidDelta" title="Code">💻</a> <a href="https://github.com/TheDavidDelta/lingva-translate/commits?author=TheDavidDelta" title="Documentation">📖</a> <a href="#design-TheDavidDelta" title="Design">🎨</a> <a href="https://github.com/TheDavidDelta/lingva-translate/commits?author=TheDavidDelta" title="Tests">⚠️</a></td>
    <td align="center"><a href="https://github.com/mhmdanas"><img src="https://avatars.githubusercontent.com/u/32234660?v=4?s=100" width="100px;" alt=""/><br /><sub><b>Mohammed Anas</b></sub></a><br /><a href="https://github.com/TheDavidDelta/lingva-translate/commits?author=mhmdanas" title="Code">💻</a></td>
    <td align="center"><a href="https://PussTheCat.org/"><img src="https://avatars.githubusercontent.com/u/47571719?v=4?s=100" width="100px;" alt=""/><br /><sub><b>TheFrenchGhosty</b></sub></a><br /><a href="https://github.com/TheDavidDelta/lingva-translate/commits?author=TheFrenchGhosty" title="Documentation">📖</a></td>
  </tr>
</table>

<!-- markdownlint-restore -->
<!-- prettier-ignore-end -->

<!-- ALL-CONTRIBUTORS-LIST:END -->

This project follows the [all-contributors](https://github.com/all-contributors/all-contributors) specification. Contributions of any kind welcome!


## License

[![](https://www.gnu.org/graphics/agplv3-with-text-162x68.png)](https://www.gnu.org/licenses/agpl-3.0.html)

Copyright © 2021 [thedaviddelta](https://github.com/thedaviddelta) & contributors.  
This project is [GNU AGPLv3](./LICENSE) licensed.
