# Optional Google translation

Set LINGVA_ENABLE_GOOGLE_SCRAPER=1 on the application server and restart it to offer Google Traduction. Leave the variable unset for local-only installations. No separate scraper container or Google Cloud key is required.

The text shortcut restores the previous engine when cleared. For files and books, extracted text is sent in segments. For transcripts only the text goes through this translation provider. Google receives the selected content in outbound request URLs. Review proxy logging before enabling this option.

Requests require explicit confirmation. With this engine selected, test cancellation first, then confirm with public sample text. Check that a refusal or rate limit is reported without retrying on another engine. Select LibreTranslate again to continue locally.
