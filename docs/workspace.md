# Espace de traduction local

Depuis la racine, lancer `docker compose -f compose.local.yml up -d --build` puis ouvrir http://127.0.0.1:8092. Vérifier les volumes avant le premier démarrage. Le volume nommé lingva-local-data conserve les ressources. Les dossiers voisins whisper, models et piper fournissent les modèles audio, nllb reçoit les téléchargements et bench-nllb sert de cache facultatif.

Générer le secret LINGVA_ADMIN_TOKEN avec `openssl rand -hex 32` et le fournir au serveur uniquement. Réserver la gestion aux administrateurs et utiliser HTTPS à distance. Les installations sont partagées. Préparer les ressources avant de passer à LINGVA_OFFLINE=1. Ce réglage de démarrage ne filtre pas les connexions sortantes.

LibreTranslate peut passer par l’anglais. Installer puis choisir une version de NLLB pour traduire directement une paire prise en charge. Vérifier la licence de chaque modèle et voix avant usage. Les moteurs distants reçoivent le texte envoyé.

LINGVA_DOCUMENT_MIB vaut 20 par défaut. Le navigateur doit aussi pouvoir décompresser et reconstruire le document. Les segments sont envoyés au serveur. La reprise facultative des livres conserve les passages traduits dans IndexedDB avec une expiration de 24 h. Éviter cette option sur un appareil partagé.
