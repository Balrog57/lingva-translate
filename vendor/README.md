# Lingva Scraper dependency

`lingva-scraper-1.3.0.tgz` is the compiled npm package of [Thana-Teros/lingva-scraper](https://github.com/Thana-Teros/lingva-scraper), source commit `dff8a0c373628e6ee1ba2245a06ca6f256d9ab94`. It is included to make Docker and Yarn installs reproducible without publishing a package to npm or requiring GitHub credentials.

SHA-256: `aad6ee2f09816a0c2a8181636c4711c30bca7ade9767a056b1ef18b22bb7410f`.

To update, build the scraper using `yarn install --frozen-lockfile && yarn build`, run its provider tests, then `yarn pack` and update the local tarball reference in `package.json` and `yarn.lock`.
