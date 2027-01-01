# Local text, documents and speech

Use Node 22 and Yarn Classic. The Windows host does not need a local Python
environment when using Docker. The test service uses English and French.

## Docker Compose

1. Start with `docker compose up -d --build` from the repository. Set
   `LINGVA_ADMIN_TOKEN` (random, at least 24 characters) in a private .env.
2. For a prebuilt local image use `docker compose -p lingva -f compose.local.yml up -d`. The standard
   port is 3000. Administration requires the token. HTTP exposes it on the network. Prefer HTTPS.
   Homelab uses port 8092 and a standalone compose.yml.
3. Compose stores configuration, models, voices and caches in the named
   volume `data` at /home/libretranslate/.local. Keep the same Compose project
   name when running down and up. Never use down -v unless deleting the data.
   On Homelab the project is lingva-translate and the volume is lingva-translate_data.
   For an existing anonymous installation, copy the contents of the old volume
   to the new volume before switching and keep the original as a backup.
   No Argos or dictionary downloads are required. Open Settings → Server to manage
   resource storage, backends, limits and CPU threads.
   Saving restarts the container. A limit change also rebuilds Next.js.
   Wait for readiness before reloading. Finish active jobs before saving.
4. Configure API addresses, models and keys in Settings → Translation.
   The data volume stores server.json and engines.json. Back up both
   privately. Disabling downloads does not block external engines.
5. Preinstalled Whisper models can be mounted read-only at /models/whisper
   (Tiny) and /models/extra (base, small, turbo).
6. On Linux, run `bash scripts/compose-auto.sh` from the checkout to detect
   local hardware, build the matching image and start the standard project.
   Preview with `bash scripts/compose-auto.sh config --services`. Keep the same
   COMPOSE_PROJECT_NAME across upgrades. Homelab uses its own standalone
   compose.yml with the Intel device and its existing port bindings.
   For manual selection, add one hardware override before `up -d`, for example
   `docker compose -p lingva -f compose.local.yml -f compose.intel.yml up -d`.
   The Intel override builds the intel target on x86-64 and exposes renderD128.
   Hardware acceleration in Settings → Server controls all local GPU backends.
   On Intel all four Whisper models support optional OpenVINO weights. Argos, NLLB and Piper use CPU.
   compose.amd.yml uses the HIP build of CTranslate2 and requires ROCm 7.2
   runtime libraries (including hiprand and hipblas) under /opt/rocm on the host.
   compose.nvidia.yml requires NVIDIA Container Toolkit and a CUDA 12.8
   compatible driver. Use `up -d --build` with these two variants on x86-64.
   Argos, NLLB and Whisper select a compatible device per model and retry on
   CPU if initialization or inference fails. Piper uses ONNX Runtime CUDA in
   the NVIDIA image and CPU in the stock AMD image. External
   translation services control their own hardware.

## Outside Docker

Google works with no model or key. To select LibreTranslate instead,
use LINGVA_TRANSLATION_PROVIDER=libretranslate and a trusted self-hosted
LINGVA_LIBRETRANSLATE_URL (defaults to http://127.0.0.1:5000).
Set LINGVA_DICTIONARY_MODE=local or off and LINGVA_AUDIO_MODE=local.
Use Python 3.11 with faster-whisper==1.2.1, LINGVA_WHISPER_PYTHON pointing
to that environment's Python and LINGVA_WHISPER_MODEL to the local model.
Run yarn install --frozen-lockfile, yarn build, then
`node node_modules/next/dist/bin/next start -p 3000`.
Use yarn test --runInBand for unit tests.

## Behavior and limits

- In the local configuration, translations entered on the home page use
  POST /api/text, including dictionary and speech output. The original URL
  routes and GET REST API still put the query in the URL. Compatibility routes require a configured local provider by default.
- The browser reads TXT, SRT and WebVTT as UTF-8,
  preserving unedited line breaks, timing, tags and cue identifiers. DOCX
  processing covers standard Word text runs in body, tables, headers, footers
  and notes. Adjacent styled runs share context. Review flagged style positions after export. The preview is plain text. Media remain embedded and unchanged.
  Protected, signed or macro-enabled documents are outside this scope.
  Archive limits are 1,500 entries and 40 MB uncompressed.
- In Settings → Server, the character limit sets both the bundled LibreTranslate
  limit and Lingva's LibreTranslate input budget. The default -1 imposes
  no character cap, matching upstream. Positive values are counted in UTF-16
  units by Lingva. The local POST endpoints still accept at most 1 MiB of
  JSON. Document passages use at most 170000 units to allow for JSON escaping.
  Documents and EPUB share a size limit. Audio has its own limit (default 20 MiB, range 1–200). Large files can exhaust browser
  memory and long requests may time out. Google and LLM adapters retain
  their 600 and 1200 unit passage budgets without a total character cap.
- The local text UI checks the encoded JSON size before POST. The document
  editor keeps input, structure and translated output in browser memory.
  Closing a document releases these references. Dense text files are checked
  against a 500000 fragment budget while parsing. This is not a RAM guarantee.
  Local translation POST responses use no-store. Legacy URL routes, explicit
  downloads and external providers have separate retention behavior.
- The browser sends unique text segments sequentially to POST /api/local.
  Cancel stops scheduling and aborts the pending browser request. A model call
  already accepted by LibreTranslate can finish. No partial export is offered.
  The client aborts after 130 seconds per translation request. Choose an explicit source
  language for very short segments.
- POST /api/transcribe accepts raw application/octet-stream WAV, MP3, FLAC,
  M4A or OGG with one audio track, up to 5 minutes and 20 MiB by default. Change LINGVA_AUDIO_MINUTES (1–120) and LINGVA_AUDIO_MIB (1–200) in Server settings. Whisper and TinyASR detect speech language. Select the destination language.
  Translation and destination speech generation start automatically by default. Export TXT, MP3 or WAV. Each process runs
  one local recognition model and admits two waiting recordings. The worker
  exits after 90 seconds of inactivity by default.
- Translation quality depends on the models, language pair, sound quality and
  segmentation. The browser does not submit binary Word files to the server.
  Check proxy logs if using a reverse proxy.

## Dictation

HTTP supports audio import. Set site_domain to the HTTPS hostname to link directly to /#dictation from the HTTP audio tab. Direct microphone streaming requires browser support and a secure context. For a trusted private network, run
`node scripts/localhost.cjs http://192.168.1.100:8092` on the client and open
http://127.0.0.1:18092/. The listener binds to loopback only. Audio and text
are forwarded over HTTP to the specified private LAN address. Use HTTPS
instead when the local network is not trusted. Do not expose this service
to the public Internet. The listener does not log or persist the samples.

In Transcrire l’audio, use Lister les micros to request permission and
choose an input. Start and stop with Alt+Shift+R or the on-screen controls.
Escape or hiding the tab cancels recording. No speaker profile is saved.
Live transcription previews speech roughly every two seconds when the worker is available.
A 500 ms pause ends a segment. Enabling live transcription also enables automatic
stop after more than five seconds of silence following speech. Either option can be disabled.

The default multilingual Tiny directory is LINGVA_WHISPER_MODEL. Optional
CTranslate2 model subdirectories base, small and turbo belong under
LINGVA_WHISPER_MODELS (../models for Compose). Copy each complete model
including its own tokenizer and vocabulary. Turbo requires the model-specific
preprocessor_config.json with feature_size 128. Check GET /api/dictation.
POST /api/transcribe supports model=tiny|base|small|turbo|tinyasr and language=auto|fr|en|de|it|es|pt|ja|ko|zh. Request progress=1 for newline-delimited progress updates on long audio. Short recordings return JSON.
New microphone recordings use WebM/Opus, Ogg/Opus or MP4 depending on browser.

## EPUB translation

Choose Translate files (Traduire des fichiers) and select an unencrypted
EPUB 2 or EPUB 3 book. Choose the source and target languages and use
Traduire. Automatic mode uses the package language for English and French.
When metadata is inaccurate, select the source manually. The source remains
untouched. Export creates a separate file named book.language.epub.

The browser reads the package and spine, XHTML resources, navigation,
NCX labels, package title and description. Only plain text segments go to
the selected engine. CSS, fonts, media, scripts, MathML,
embedded SVG and other binary resources are not translated. Image text,
alternative text in attributes, code, preformatted sections and explicitly
excluded text are left as authored. All original tag attributes, including
language attributes, are retained. The first dc:language text is updated.
Page breaks can shift with translated text. Check fixed-layout books visually.

Inline formatting is matched against the complete translated paragraph.
When reliable placement cannot be established, the original text nodes are
translated separately and listed under Passages à relire. The preview is
limited to the first passages. The full book is exported. Annuler and
Reprendre operate in the current tab. Successful segments are cached in
memory until the book is replaced, the language pair changes on a new run,
or the page is reloaded. No fixed book-wide time limit applies. A single
request times out after two minutes. No incomplete export is offered.

Limits: 20 MiB uploaded locally, 200 MiB unpacked, 10,000 ZIP entries,
16 MiB per XML document. UTF-8 and BOM-marked UTF-16 are supported.
Signed books and encrypted content are rejected. Font obfuscation resources
are copied without modification. The package must have a readable XHTML
spine. Use Python 3.10+ to compare the original and exported markup:

    python scripts/check-epub.py source.epub source.fr.epub

This compares literal tags in edited publication documents, verifies ZIP
integrity, and checks all other entries byte for byte. Run EPUBCheck on both
books separately to distinguish pre-existing errors from export regressions.

## Import unique et moteurs locaux

Dans **Traduire des fichiers**, sélectionner un seul document. Lingva ouvre le lecteur adapté à son extension. Les réglages de chapitre et de contexte apparaissent pour un EPUB. Fermer le livre pour changer de fichier. Cliquer sur **Traduire** pour lancer le traitement. Un seul fichier est actif, même si sa traduction nécessite plusieurs passages.

Dans **Whisper / TinyASR**, installer uniquement les groupes de langues TinyASR nécessaires parmi les neuf langues de l’interface. Les fichiers communs sont réutilisés. La détection automatique est limitée aux langues installées. Les poids INT4, le détecteur de langue et le détecteur de voix sont vérifiés par taille et SHA-256. Le modèle actif est chargé à la demande. Hors Docker, compiler la bibliothèque avec scripts/build-tinyasr.py dans un dossier de travail vide puis cargo build --offline --release --features c-api. Définir LINGVA_TINYASR_LIB et LINGVA_TINYASR_MODELS. Le décodage utilise le même environnement Python que Whisper. Le choix du modèle est conservé dans le navigateur. Maintenir Ctrl + Maj + Espace pour dicter. Les exports SRT et VTT reprennent la transcription originale. OpenVINO fournit des plages de parole, les autres moteurs des mots horodatés.

**Piper / Qwen3-TTS** permet de choisir une voix et de la préécouter. Le fichier compose.yml inclut les bibliothèques Qwen pour CPU. WITH_QWEN_TTS=0 lors de la construction permet de les omettre. Les poids CustomVoice 0.6B (~2,33 Gio) se téléchargent séparément dans les paramètres protégés et restent dans le volume. Hors Docker, définir LINGVA_QWEN_PYTHON et LINGVA_QWEN_MODEL avec le chemin absolu de Python et le dossier du modèle. La synthèse fonctionne sans Internet après installation. Un processus est libéré après 90 secondes d’inactivité. La première lecture nécessite le chargement du modèle.

## Google Traduction sur sélection explicite

La page principale laisse le choix du moteur si aucun moteur local n’est disponible. Sélectionner Google Scraper autorise l’envoi des passages à traduire sans confirmation supplémentaire. Les routes de compatibilité sans sélecteur utilisent LibreTranslate par défaut. Réserver LINGVA_COMPAT_ENGINE=google-scraper aux déploiements qui autorisent explicitement les appels distants de ces routes. Le choix d’un serveur Ollama, LM Studio ou compatible OpenAI lui transmet le texte et, le cas échéant, le contexte. Vérifier son adresse.

Pour installer LibreTranslate, choisir les directions voulues dans les paramètres,
puis redémarrer Lingva après la première installation ou la dernière suppression.
Les modèles déjà présents sont réutilisés. Les ressources se téléchargent uniquement à la demande dans les paramètres protégés.
Un serveur LibreTranslate existant peut être indiqué avec LINGVA_LIBRETRANSLATE_URL.
Pour une installation hors Docker, utiliser LINGVA_TRANSLATION_PROVIDER=libretranslate.
Pour désactiver Google, utiliser le sélecteur des moteurs dans les paramètres ou,
sur une nouvelle installation, LINGVA_ENABLE_GOOGLE_SCRAPER=0.

Pour un fichier ou un livre, seuls les passages à traduire sont envoyés.
Pour la voix, Whisper ou TinyASR reste local et seule la transcription peut être envoyée.
L’éclair commande la traduction automatique du texte et des transcriptions.
Sélectionner un fichier audio puis cliquer sur Transcrire pour lancer le moteur choisi.
Pour les documents et les livres, cliquer sur Traduire. Google peut refuser les
requêtes anonymes, notamment avec les codes 403 ou 429. Aucun moteur de secours
n’est appelé. Une clé Google Cloud n’est pas utilisée pour ce mode.

## Moteurs de traduction et langues

LibreTranslate puis NLLB sont proposés en priorité. Le choix du moteur vaut pour le texte,
les documents, les EPUB et la traduction après transcription. Whisper et TinyASR assurent la reconnaissance vocale sur le serveur. Les traductions LLM utilisent les langues
proposées par l’instance Lingva. Aucun basculement automatique vers Internet.

Dans Paramètres → Traduction, saisir une adresse accessible depuis le conteneur,
le modèle et la clé éventuelle. Utiliser la racine pour Ollama et une base
terminée par /v1 pour LM Studio et les API compatibles OpenAI.

Un serveur personnalisé reçoit le texte et le contexte. Choisir un hôte de confiance.
La roue dentée à gauche du thème ouvre les paramètres. Après déverrouillage, les réglages de traduction remplacent les valeurs de déploiement pour tous les utilisateurs. Les profils et clés sont écrits dans le volume privé, dans engines.json (permissions 0600). Une nouvelle adresse ne reprend pas la clé précédente. « Réglages du déploiement » supprime la surcharge. Ne pas exposer le service sur Internet.

Dans « Traduire des fichiers », ouvrir un EPUB puis « Découpage du livre par section ».
Les passages suivent les documents du livre dans leur ordre de lecture. Les paragraphes
courts sont regroupés pour les modèles de langue. Le budget par défaut est de
450 jetons cl100k_base, avec des options à 300 et 800 jetons ou 600, 900 et 1 200
caractères. Le compteur est exécuté localement et peut différer du tokenizer du moteur.
Un paragraphe trop long est divisé entre deux phrases. Une phrase seule peut dépasser
le budget. Au-delà de 8 192 unités UTF-16 par requête, le traitement s’arrête.
Les marqueurs numérotés restent locaux à chaque passage. Si le moteur les altère,
Lingva réessaie à l’échelle du paragraphe puis signale les passages à relire.
Avec le contexte activé, le LLM reçoit jusqu’à 800
caractères de traduction précédente dans la section courante. Le navigateur réassemble
le livre en conservant les attributs, les balises et les ressources. Après annulation,
la reprise fonctionne dans le même onglet tant que le livre, la paire et le moteur
ne changent pas. Relire les passages signalés et vérifier les cadres des livres fixes.

La fenêtre « Paramètres de Lingva » distingue les dictionnaires des modèles directionnels Argos
reliés à l’anglais. Une clé LINGVA_ADMIN_TOKEN aléatoire de 24 caractères ou plus
est nécessaire pour modifier les ressources. Utiliser uniquement une connexion de
confiance, idéalement HTTPS ou un tunnel SSH. Sur Homelab, la clé est dans le
fichier privé /DATA/AppData/lingva-translate/.env. La commande PowerShell suivante
la copie dans le presse-papiers sans l’imprimer dans le terminal.

    ssh homelab "sed -n 's/^LINGVA_ADMIN_TOKEN=//p' /DATA/AppData/lingva-translate/.env" | Set-Clipboard

Effacer le presse-papiers après usage. Les installations se lancent uniquement depuis le menu déverrouillé.
Serveur affiche les tailles sur disque (y compris les poids OpenVINO de Whisper)
et l’espace libre du volume. Les liens physiques sont comptés une seule fois.
La durée estimée concerne le transfert. L’indexation des dictionnaires continue ensuite.
Installer les deux sens nécessaires. Après un changement de modèle, attendre
le rechargement du moteur puis actualiser la page après une minute. La liste
statique peut demander une deuxième actualisation. Le dictionnaire seul ne
donne pas la capacité de traduire une langue.

## Prononciation locale avec Piper

Pour préinstaller des voix, monter un dossier sous /models/piper et y déposer les fichiers .onnx et .onnx.json de chaque voix, en conservant leur nom.

- [fr_FR-siwis-medium](https://huggingface.co/rhasspy/piper-voices/tree/main/fr/fr_FR/siwis/medium), corpus [SIWIS, Université d’Édimbourg](https://datashare.is.ed.ac.uk/handle/10283/2353), CC BY 4.0.
- [en_US-ljspeech-high](https://huggingface.co/rhasspy/piper-voices/tree/main/en/en_US/ljspeech/high), corpus LJSpeech, domaine public.

Activer Piper dans Paramètres → Serveur. La lecture complète utilise des fragments de 200 caractères maximum. eSpeak NG prend le relais si la voix est absente ou indisponible. Désactiver Piper pour conserver uniquement eSpeak NG en mode local.

## Optimisation locale

Pour Tiny, Base et Small, placer les fichiers OpenVINO/whisper-{tiny,base,small}-int8-ov dans share/openvino-{tiny,base,small} en gardant le modèle CTranslate2 correspondant. Pour accélérer Turbo avec un GPU Intel, installer les fichiers du [modèle OpenVINO Turbo INT8](https://huggingface.co/OpenVINO/whisper-large-v3-turbo-int8-ov) dans share/openvino-turbo du volume de données, en plus du modèle Turbo CTranslate2 de secours. Ajouter compose.intel.yml à la commande Compose de construction et de démarrage. Le processus accède à /dev/dri/renderD128 et réutilise la compilation GPU dans le volume local. Ce cache ne contient aucun enregistrement.

Dans les paramètres administrateur, CPU · RAM · Whisper affiche le temps CPU cumulé du conteneur et sa mémoire anonyme. Les réglages de 1 à 4 threads concernent le mode CPU. Le délai de libération (0 à 900 secondes) s'applique après une transcription. Piper permet d'installer et de sélectionner [Tom](https://huggingface.co/rhasspy/piper-voices/blob/main/fr/fr_FR/tom/medium/MODEL_CARD) ou [Ryan](https://huggingface.co/rhasspy/piper-voices/blob/main/en/en_US/ryan/medium/MODEL_CARD). Le téléchargement manuel demande une connexion au Hub et le droit correspondant. Les modèles restent sur le serveur jusqu'à leur suppression.

Les lots de documents sont limités à 64 Mio au total. Chaque fichier garde sa limite individuelle. Les passages LibreTranslate sont groupés par huit au maximum. Deux requêtes de traduction au plus sont actives dans une page. Les livres avec contexte restent séquentiels. La pause prend effet après les requêtes en cours. Les passages réussis sont réutilisables dans l'onglet ouvert. Fermer ou recharger cet onglet efface la progression. Les indices de noms propres sont calculés en mémoire pendant la traduction du livre.

Un redémarrage du même conteneur réutilise une compilation Next.js terminée. Recréer le conteneur après modification du code ou de sa configuration. LINGVA_FORCE_BUILD=1 force la recompilation au lancement.

### NLLB-200 local et Google Traduction

Dans **Paramètres → NLLB**, déverrouiller l’administration avec le jeton admin.
Choisir les versions à télécharger ou à supprimer. Chaque version installée
apparaît dans le sélecteur de moteur, sans redémarrage. Le chargement sur CPU
se fait à la première traduction. Changer de version libère la précédente.
Après 90 secondes d’inactivité, le serveur libère le modèle.
La suppression est refusée pendant une requête de traduction sur cette version.

| Version INT8 | Installation | Source |
|---|---:|---|
| 600M distillé | 601 Mio | [JustFrederik](https://huggingface.co/JustFrederik/nllb-200-distilled-600M-ct2-int8) |
| 1,3B standard | 1 325 Mio | [JustFrederik](https://huggingface.co/JustFrederik/nllb-200-1.3B-ct2-int8) |
| 3,3B | 3 218 Mio | [KomorebiAI](https://huggingface.co/KomorebiAI/nllb-200-3.3B-int8-ct2) |

Les modèles de Meta sont sous licence CC BY-NC 4.0, réservés aux usages non
commerciaux. Lingva propose 123 destinations. Pour les textes courts ou les
langues rares, sélectionner explicitement la langue source.

Compose monte le dossier dédié `../nllb` en écriture. Le compte du service
(UID 1032) devient propriétaire de ce dossier si nécessaire. Les quatre
fichiers du 600M historique à la racine restent utilisables. Les nouvelles
installations utilisent des sous-dossiers par version. Les empreintes SHA-256
et les révisions sont fixées dans `scripts/nllb_packages.py`. Le démarrage ne télécharge aucune ressource.
Le réglage de synthèse vocale commande le service Piper. Whisper transcrit le son.
Si des fichiers sont disponibles dans `../bench-nllb/6`, `13` ou `33`,
« Installer depuis le serveur » utilise ces copies en lecture seule. La
suppression via Lingva conserve ce cache indépendant.
LINGVA_MEMORY_LIMIT règle la limite du conteneur (8g par défaut pour le
chargement du 3,3B). Les usages simultanés de Whisper et NLLB peuvent
nécessiter davantage de mémoire.

LINGVA_NLLB=0 désactive le moteur. Sans poids, le menu le masque.
LINGVA_ENABLE_GOOGLE_SCRAPER=1 affiche Google Traduction. Cette option envoie
les passages à Google.
Aucun basculement automatique de NLLB vers Google.

## Administration des moteurs et des ressources

Après déverrouillage, les cases de Traduction et de Fonctions (Serveur)
s’appliquent immédiatement. Les profils et les clés restent dans engines.json.
Les choix d’activation sont conservés dans switches.json. Le mode texte reste
disponible. Si aucun moteur local n’est actif, choisir explicitement un moteur
externe. Les réglages de démarrage ont leur propre bouton de redémarrage.

Les téléchargements Whisper et Piper sont vérifiés par taille et SHA-256.
Le volume persistant contient share/lingva-whisper/{tiny,base,small,turbo,tinyasr}
et share/lingva-voices. Pour migrer des modèles montés en lecture seule,
copier chaque modèle dans son répertoire, donner les droits à 1032:1032,
puis retirer les anciens montages de modèles. Garder les originaux en sauvegarde.
Les ressources restées sur un montage externe sont protégées en lecture seule.

Dans Whisper, le mode automatique recalcule le plafond à partir des processeurs
accessibles et du quota du conteneur. Dans Piper, choisir la voix par langue
dans la liste des voix installées. La première voix disponible est utilisée en
l’absence de choix explicite. Les voix espagnoles et japonaises partagent un
fichier par langue. Supprimer ce fichier retire les deux locuteurs associés.

## Sécurité et limites côté serveur

- Garder le fichier .env hors du dépôt, avec des droits réservés au compte de service.
- LINGVA_SETTINGS_KEY accepte 64 chiffres hexadécimaux aléatoires (32 octets).
  Cette clé facultative chiffre engines.json en AES-256-GCM au prochain enregistrement.
  Sauvegarder la clé séparément avant activation. Un fichier chiffré exige la même clé
  à chaque démarrage. Pour migrer un ancien fichier, ouvrir les réglages et enregistrer
  un moteur. Une clé manquante ou erronée bloque la lecture et les écritures.
- LINGVA_ENGINE_ORIGINS accepte des origines séparées par des virgules, sans chemin
  ni barre finale. Par exemple http://127.0.0.1:18500,http://ollama:11434.
  En l’absence de liste, les serveurs personnalisés habituels restent accessibles.
  La vérification porte sur les URL et ne remplace pas un filtrage réseau sortant.
- Les limites par adresse du pair TCP sont de 24 requêtes simultanées et 1 200
  requêtes par minute par processus. Derrière un proxy, les clients peuvent partager
  ce quota. Les requêtes pour les modèles de langage passent par une file de deux
  tâches simultanées. Chaque passage dispose de 115 secondes d’attente puis de
  115 secondes de traitement. Les journaux du proxy doivent masquer les URL de
  traduction historiques, qui peuvent contenir du texte.
- Exécuter yarn audit:production pour contrôler les dépendances. Le workflow Docker
  vérifie le résumé de l’audit et bloque la publication en cas d’alerte critique.

## Index Translate Omni et Strata

Choisir le moteur personnalisé et utiliser l’adresse de l’API compatible OpenAI
terminée par /v1. Le serveur Lingva doit pouvoir joindre cette adresse. Pour un
test sur le même PC hors Docker, utiliser http://127.0.0.1:18500/v1 si Strata écoute
sur ce port. Saisir la clé et sélectionner le modèle renvoyé par Strata. Dans un
conteneur, 127.0.0.1 désigne le conteneur lui-même.

Le connecteur reconnaît les identifiants contenant Index-Translate-Omni. Il transmet
les passages comme chaînes JSON et vérifie les marqueurs numérotés de mise en forme.
Pour un essai texte, commencer avec 8 192 jetons, une session et le cache KV int8.
Conserver le modèle sur un disque dont la lecture aléatoire est suffisamment rapide.

### Traduire une image avec Index Translate Omni

Dans **Traduire des fichiers**, sélectionner un moteur personnalisé ou LM Studio
dont l’identifiant contient `Index-Translate-Omni`. Les fichiers PNG, JPEG et WebP
peuvent être mélangés aux documents. Le résultat est du texte exportable en TXT.
La mise en page de l’image n’est pas reconstruite. Relire les chiffres et les noms
propres, en particulier sur les petites écritures.

`POST /api/image?engine=custom&source=auto&target=fr` reçoit le fichier brut
en `application/octet-stream`. Limite par défaut de 20 Mio et plafond de 32 millions
de pixels. Le serveur vérifie le format et l’orientation, retire les métadonnées et
limite le côté le plus long à 2 048 px. Seul le moteur sélectionné reçoit l’image.
Un résultat `[NO_TEXT]` produit une réponse 422. Vérifier la compatibilité vision
du serveur, car le nom du modèle seul ne la garantit pas.

#### Essai local sous Windows avec Strata 0.1.94

Après import de la variante Q8_0 dans Strata, vérifier le profil avec PowerShell 7
depuis le dépôt. Adapter si nécessaire les chemins via `-Template`, `-KeyPath`,
`-VisionExe` et `-ModelDir`. Le profil d’import doit référencer le bon tokenizer.

```powershell
./scripts/start-index-omni.ps1 -Check
./scripts/start-index-omni.ps1
```

Le lanceur utilise le modèle Q8_0 et le projecteur **Index** mmproj-f16 du même
répertoire. Il crée un profil temporaire, lit la clé locale et écoute uniquement
sur `http://127.0.0.1:18500/v1`. Arrêter avec Ctrl+C. Dans une instance Lingva
sur le même PC, autoriser l’origine `http://127.0.0.1:18500` si la liste des
origines est configurée. Renseigner l’URL complète avec /v1, la clé et le modèle
de /v1/models dans les paramètres. Aucun tunnel ni service permanent n’est créé.

Sur RTX 5070 Ti 16 Go avec 96 Go de RAM, le profil testé utilise 8 192 jetons,
un seul traitement simultané, préremplissage par blocs de 512, KV int8, MTP
désactivé, vision GPU plafonnée à 2 048 jetons. Lingva demande une température
nulle et désactive la réflexion. L’option `-CpuVision` utilise 8 threads pour
l’image si la VRAM est sollicitée. Utiliser un SSD rapide pour le chargement.
Les essais ont utilisé une copie temporaire sur SSD. Le démarrage sur le disque
d’origine peut être nettement plus long.

Les [exemples officiels](https://huggingface.co/IndexTeam/Index-Translate-omni-35B/blob/main/NATIVE_INFERENCE.md)
portent sur un autre matériel. Ce profil correspond aux essais locaux.
