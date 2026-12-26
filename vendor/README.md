# Lingva Scraper dependency

`lingva-scraper-1.2.0.tgz` is the compiled npm package of [Thana-Teros/lingva-scraper](https://github.com/Thana-Teros/lingva-scraper), source commit `83a8c9b76651bee4bffd4bc218eb27a2487cb898`. It is included to make Docker and Yarn installs reproducible without publishing a package to npm or requiring GitHub credentials.

SHA-256: `1eac98dc148bd06ef9b3e02480851e9c415cde99c940bfe0f248a4c121f5642b`.

To update, build the scraper using `yarn install --frozen-lockfile && yarn build`, run its provider tests, then `yarn pack` and update the local tarball reference in `package.json` and `yarn.lock`.
