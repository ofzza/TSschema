# Publishing `@ofzza/tsschema`

How to release a new version to [NPM](https://www.npmjs.com/package/@ofzza/tsschema). Releases follow the branching model in `AGENTS.md`: work lands on `develop`, a release merges `develop` into
`master`, and NPM is published from `master`.

## Showroom on GitHub Pages

This repository's showroom ([ofzza.github.io/TSschema](https://ofzza.github.io/TSschema/)) is built by [`showroom`](https://www.npmjs.com/package/@ofzza/showroom) from `showroom.json` and published to GitHub Pages by `.github/workflows/showroom.yml`, on every push to `master`, so it shows the latest release. The workflow builds it (with `--trust`, running the showcases) in a job that can only read the repository, and deploys it from a second job, the only one allowed to write to Pages. Set it up once, in the GitHub repository's settings:

- [ ] **Settings › Pages › Build and deployment › Source** is "GitHub Actions".
- [ ] **Settings › Environments › `github-pages` › Deployment branches and tags** allows `master`. GitHub only lets the default branch (`develop`) deploy to this environment, so without it the deployment fails with "Branch "master" is not allowed to deploy to github-pages due to environment protection rules". The environment appears once Pages is set up.

## Pre-publish checklist

Go through every item before each publish.

### Repository state

- [ ] `develop` is clean (`git status`) and up to date with `origin/develop`.
- [ ] `npm run ci` passes locally (build, ESLint, Prettier, unit tests and type checks).
- [ ] GitHub Actions CI is green on `develop` for both Node 22 and Node 24.
- [ ] Generated fixtures are fresh: `npm run fixtures` leaves `git status` clean. (`src/codegen/index.test.ts` catches stale fixtures too.)

### Package metadata (`package.json`)

<!-- prettier-ignore-start -->

- [ ] `version` is the version being released and has never been published (`npm view @ofzza/tsschema versions`). Below `1.0.0`, bump the minor version
      for breaking changes and the patch version for everything else.
- [ ] `description` and `keywords` describe the library's intended scope. Below `1.0.0` they may name planned but not yet implemented functionality
      (e.g. runtime reflection, while the README Roadmap still says it is in progress) — do not flag or strip that. From `1.0.0` on, they must only claim
      what the released version actually does.
- [ ] `dependencies` only lists packages that published `.d.ts` / `.js` files import (currently just `@types/json-schema`). To check, build declarations
      and grep `dist/` for non-relative imports:
      ```sh
      npm run build && grep -rhn "from '" dist --include=*.d.ts | grep -v "from '\.\{1,2\}/"
      ```
      The only match should be `json-schema`.
- [ ] Every entry in `exports` and `bin` points at a file that exists in `dist/` after `npm run build`.

<!-- prettier-ignore-end -->

### Package contents

- [ ] `npm pack --dry-run` lists only `dist/**`, `README.md`, `LICENSE` and `package.json`, with no tests, `res/` fixtures, `_legacy.gitignore/` or
      stale modules from earlier builds.
- [ ] `dist/codegen/bin.js` starts with `#!/usr/bin/env node`.

### Documentation

- [ ] `README.md` `# Usage` matches the current exports and behaviour, and its samples have been verified against `tsc` (see
      [Verifying README samples](AGENTS.md#verifying-readme-samples)).
- [ ] The README `# Roadmap` matches what this version ships.
- [ ] `AGENTS.md` [Exports](AGENTS.md#exports) matches `src/index.ts` and `src/codegen/index.ts`.
- [ ] Release notes are written for this version: what changed, and any breaking change to `TSSchemaFragment`, `TSSchemaType`, `TSSchemaJSONSchema`
      or `TSSchemaJSONCollection`, which every consumer's generated code imports.

### Consumer smoke test

<!-- prettier-ignore-start -->

- [ ] The packed tarball works when installed into a new project. From an empty scratch directory:
      ```sh
      npm pack --pack-destination . <path-to-repo>
      npm init -y && npm pkg set type=module
      npm install ./ofzza-tsschema-<version>.tgz typescript@5
      ```
      Then confirm that:
  - [ ] `npx tsschema generate --models schema.json` generates `schema.d.json.ts` and `schema.models.ts`.
  - [ ] `npx tsschema generate --check --models schema.json` reports the files as unchanged and exits with `0`.
  - [ ] A file importing types from `@ofzza/tsschema`, the generated models and `generateFiles` from `@ofzza/tsschema/codegen` compiles under
        `tsc --noEmit --strict --allowArbitraryExtensions --resolveJsonModule`, both with `--module nodenext` and with
        `--module esnext --moduleResolution bundler`.
  - [ ] An invalid value (e.g. a wrong enum member) fails to compile.

<!-- prettier-ignore-end -->

### NPM access

- [ ] `npm whoami` prints your account. If it doesn't, run `npm login`.
- [ ] You have the 2FA one-time password ready if the account requires it.

## Packaging and publishing steps

1. **Bump the version on `develop`.** This updates `package.json` and `package-lock.json`, commits, and creates the `v<version>` tag:
   ```sh
   git checkout develop && git pull
   npm version <version>            # e.g. 0.1.0, or patch / minor / major
   git push origin develop --follow-tags
   ```
2. **Merge `develop` into `master`.** Open a pull request from `develop` to `master`, wait for CI to pass on it, and merge it as a fast-forward, so
   that `master` ends up at the very commit `develop` is at, the one the `v<version>` tag points to:

   ```sh
   git push origin develop:master      # fast-forwards master to develop; GitHub marks the pull request merged
   git fetch origin && git rev-parse origin/master develop   # must print the same commit twice
   ```

   Never use GitHub's "Rebase and merge": it re-creates every commit on `master` (same changes, new commits), so `master` leaves `develop`'s
   history and the tag. "Create a merge commit" works too, but adds a commit `develop` does not have. `master` never receives any other direct
   commits.

   The merge into `master` also publishes the showroom: check that the `Showroom` workflow run passes, and that [ofzza.github.io/TSschema](https://ofzza.github.io/TSschema/) shows the new version (see [Showroom on GitHub Pages](#showroom-on-github-pages)).

3. **Check out the released `master`:**
   ```sh
   git checkout master && git pull
   git status                       # must be clean
   ```
4. **Do a dry run:**
   ```sh
   npm publish --dry-run
   ```
   This runs `prepare` (a clean build) and `prepublishOnly` (`npm run ci`), and prints the tarball contents without uploading. Check the file list,
   `name` and `version`.
5. **Publish:**

   ```sh
   npm publish                      # add --otp=<code> if 2FA asks for it
   ```

   `prepublishOnly` runs `npm run ci` before the upload, which takes a while, so generate the code right before running the command.
   `publishConfig.access: public` is already set, so the scoped package is published publicly without `--access public`.

   A prerelease (e.g. `0.1.0-alpha.2`) is published with `--tag alpha`. While there is no stable version, also move `latest` to it, so a plain
   `npm install @ofzza/tsschema` gets the newest alpha. This is a separate write to the registry, so it needs a **fresh** 2FA code, as the one used
   to publish has already been spent:

   ```sh
   npm publish --tag alpha --otp=<code>
   npm dist-tag add @ofzza/tsschema@<version> latest --otp=<new-code>
   ```

6. **Verify the release:**
   ```sh
   curl -s https://registry.npmjs.org/@ofzza%2ftsschema | jq '."dist-tags"'
   ```
   Query the registry directly rather than with `npm view @ofzza/tsschema dist-tags`. Right after publishing, `npm view` can keep showing the previous
   version and tags for minutes, even with `--prefer-online`. Then check that the package page at https://www.npmjs.com/package/@ofzza/tsschema shows the new version and README.
   Then re-run the [consumer smoke test](#consumer-smoke-test) with `npm install @ofzza/tsschema@<version>` in place of the tarball.
7. **Create the GitHub release** for the `v<version>` tag, using the release notes from the checklist.
8. **Continue on `develop`:**
   ```sh
   git checkout develop
   ```

If a published version turns out broken, do not unpublish it. Publish a fixed patch version, and deprecate the broken one:

```sh
npm deprecate @ofzza/tsschema@<version> "<reason>, use <fixed-version>"
```
