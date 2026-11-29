# Releasing

Every package shares one version: the npm packages `@agent-pets/opencode`, `@agent-pets/kilo` and `@agent-pets/pi`, and the Claude Code plugin.

## Cut a release

1. Set the new version in every package. The version has no `v`; the tag in step 2 does:

   ```sh
   bun scripts/release.ts version x.x.x
   ```

   Open a pull request with the change and merge it.

2. Tag `main` and push the tag:

   ```sh
   git tag vx.x.x
   git push origin vx.x.x
   ```

The tag starts the Publish workflow (`.github/workflows/publish.yml`). The workflow:

- checks that the tag matches the version of every package,
- runs lint, format, typecheck, the tests and the bundle checks,
- publishes each npm package with npm trusted publishing, so no npm token is stored and each package gets provenance.

The workflow skips a version that is already on npm, so it is safe to run it again. Claude Code installs the plugin from git, so the tag is also the plugin's release.

## Check before you tag

- `bun scripts/release.ts check vx.x.x` confirms that every package is at `x.x.x`.
- `bun scripts/release.ts publish --dry-run` packs each npm package and shows what it would publish, without publishing.
