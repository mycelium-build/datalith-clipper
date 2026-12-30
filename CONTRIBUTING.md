# Contributing

We welcome contributions! Here's how you can get involved:

## Getting Started

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'feat: add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## Project Guidelines

- Your branch name should follow [Conventional Branch](https://conventionalbranch.org/) format
- Use TypeScript with strict compiler checks
- Follow the existing code style
- Add doc comments for public items
- Write clear, descriptive commit messages following [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/) style

## Testing

Before submitting a pull request, please ensure that:

1. The project builds without errors (`npm run build`)
2. You run the formatter (`npm run fmt:check`)
3. You run the linter and fix all issues (`npm run lint`)
4. All tests pass (`npm test`)
5. The code follows the project guidelines
6. New functionality includes appropriate tests

## Third-Party Notices

When adding an npm dependency, update `package.json` and `package-lock.json`.
When adding a bundled asset, update `scripts/licenses/assets.json` and include its license file.
Do not edit `THIRD-PARTY-NOTICES.md` by hand; regenerate it with:

```bash
npm run licenses:generate
```

Before submitting a pull request, verify the result with:

```bash
npm run licenses:check
```

## Dependency Overrides

The `htmlparser2` entry in `overrides` (`package.json`) is temporary. `linkedom` 0.18.15, which the tests use, depends on `htmlparser2` 10, which brings in `domutils` 3.2.2 and its six security advisories. The override forces `htmlparser2` 12, which uses the fixed `domutils` 4, although `linkedom` does not officially support it yet.

Remove it once the installed `linkedom` depends on `htmlparser2` 12 or later. To check, run:

```bash
npm explain htmlparser2
```

While the override is needed, the output says `(was "^10.1.0") from linkedom`. To remove it:

1. Delete the `htmlparser2` line from `overrides` in `package.json`.
2. Run `npm install`, then `npm run licenses:check`.
3. Check that `npm audit` reports no vulnerability on `domutils`.

## Development Setup

### Prerequisites

- Node.js and npm
- Git
- [prek](https://prek.j178.dev), to run the Git hooks
- GitHub access to download public assets from the latest stable Datalith release

### Installation

1. Clone the repository:

    ```bash
    git clone https://github.com/mycelium-build/datalith-clipper.git
    cd datalith-clipper
    ```

2. Install dependencies and enable the Git hooks:

    ```bash
    npm ci
    brew install prek        # or: uv tool install prek, or: cargo install --locked prek
    prek install
    ```

    `prek install` reads `.pre-commit-config.yaml` and installs both hooks once for the clone:

    | Hook       | Runs when                                        | What it does                                                        |
    | ---------- | ------------------------------------------------ | ------------------------------------------------------------------- |
    | pre-commit | staged files                                     | `vp fmt` formats them and stages the result; `vp lint`, `stylelint` |
    | pre-commit | `package*.json`, notices or license files staged | `licenses:check`; stale notices are regenerated and staged          |
    | pre-push   | the pushed commits touch code or `package*.json` | `npm run check`, `npm test`                                         |

    The formatting and notice fixes only touch what you staged: prek sets unstaged changes aside while the hooks run.
    If a fix conflicts with unstaged changes in the same file, prek drops it and stops the commit; format or stage the file yourself and commit again.
    A `licenses:check` failure that regenerating the notices does not explain stops the commit.
    Run every pre-commit hook on the whole tree with `prek run --all-files`.
    Bypass a hook once with `--no-verify`; CI runs the same checks.
    The pre-push check fetches assets and generates its inputs automatically.

3. Build:

    ```bash
    npm run build        # bundles to dist/chrome and dist/firefox
    ```

4. Load the unpacked extension:

    - **Chrome**: `chrome://extensions` → Developer mode → Load unpacked → `dist/chrome`
    - **Firefox**: `about:debugging#/runtime/this-firefox` → Load Temporary Add-on → pick any file in `dist/firefox`

5. Rebuild on change while developing:

    ```bash
    npm run watch
    ```

### Development Workflow

1. Make changes to the source code in the `src/` directory.

2. Run tests:

    ```bash
    npm test
    ```

3. Check for lint issues:

    ```bash
    npm run lint
    ```

## Datalith API compatibility

The Clipper supports Datalith local API version 1. Before listing vaults or saving a note,
it calls `/ping` and checks `api_version`, independently of the app's release version.
A missing or older API version asks the user to update Datalith; a newer version asks
for a Clipper update. Both block vault requests and note writes. The check runs for each
operation; an unreachable app keeps the existing launch-and-retry behavior.

## Dependency updates

Dependency updates are opened by a self-hosted Renovate run from datalith-app (`renovate.json`); its Dependency Dashboard is an issue of this repository. After an npm update, `scripts/renovate-post-upgrade.sh` regenerates `THIRD-PARTY-NOTICES.md`.

## Asset sources

Every build and watch startup syncs assets from the latest stable Datalith release,
then regenerates icons, themes and bundled license notices. Development overrides
can be set in `.env` or on the command line:

```bash
DATALITH_SOURCE_REF=main npm run build
DATALITH_SOURCE_REF=v1.1.0 npm run build
DATALITH_SOURCE_DIR=../datalith-app npm run build
```

Local directory overrides are refused in CI. Stable tags are cached under `.cache/`;
branches are refreshed on each build. Restart watch mode to refresh assets.
Public clones need no token; `GH_TOKEN`, `GITHUB_TOKEN` or `DATALITH_READ_TOKEN`
can raise the GitHub API rate limit.

`npm run check` fetches current assets, checks their licenses and committed npm
notices, then generates themes/icons before checking the project. It works without
a prior build. `npm run licenses:check` also fetches assets when run on its own.
Each build includes complete notices for the assets it bundles.

## Releases

The first official release is **0.1.0**. `fix:` proposes a patch, `feat:` a minor,
and `!` or `BREAKING CHANGE` a major, including before 1.0. `chore:` alone does
not propose a release.

After successful CI on `main`, release-please opens a version and changelog PR.
Merging it immediately creates a `vX.Y.Z` tag and draft release, as in the app. The release workflow builds,
checks and packages Chrome/Firefox, records the asset tag in the release notes,
and publishes the ZIPs. There is no automatic PR merge or store publication.

If publication fails, use **Re-run failed jobs** to reuse the saved archives.
The workflow also accepts an existing tag for a manual rebuild while its release
is still a draft. Published releases cannot be overwritten.

## Our stance on AI

We allow PR made with AI, but you are responsible for your code. This implies that you have reread all your code and reaches a good quality. You should always understand what you have done. If you clearly did not read the code or it is fully vibe coded we allow ourselves to close the PR without reason.

## License

By contributing to this project, you agree that your contributions will be licensed under the MIT License.

## Toolchain

Vite+ runs formatting, linting and tests through the existing `npm run fmt`, `npm run lint` and `npm test` commands. Their shared configuration is in `vite.config.ts`. Like the site, `npm run check` combines formatting, type-aware linting, type checking and Stylelint. It runs in CI and before pushing. `npm run typecheck` remains available for the standalone TypeScript check. The Chrome/Firefox extension build remains the custom Rolldown script in `scripts/build.ts`.

Keep `vite-plus`, its `vite` alias and the bundled Vitest override aligned; Renovate groups these updates.
