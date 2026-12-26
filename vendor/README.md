# Lingva Scraper dependency

`lingva-scraper-1.3.1.tgz` is the compiled npm package of [Thana-Teros/lingva-scraper](https://github.com/Thana-Teros/lingva-scraper), source commit `9df4ea2c038e1cdf454c9dfe4cf050a0d88d8714`. It is included to make Docker and Yarn installs reproducible without publishing a package to npm or requiring GitHub credentials.

SHA-256: `57d71e678270c88cd3d8e7405c1fbb6d0047b394beffec2f21f2a7e13aa9e275`.

To update, build the scraper using `yarn install --frozen-lockfile && yarn build`, run its provider tests, then `yarn pack` and update the local tarball reference in `package.json` and `yarn.lock`.
