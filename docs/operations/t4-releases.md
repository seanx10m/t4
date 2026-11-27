# T4 releases

T4 ships as GitHub releases that the desktop app installs through electron-updater (Squirrel.Mac).
Builds are for the maintainer's own Macs, so they are signed with an Apple Development certificate and are not notarized.

## Cut a release

1. Check out `t4/sovereign` or `main` with a clean tree.
2. Run `node scripts/t4-release.ts` (`--bump=minor` or `--bump=major` to change the bump; the default is patch).
3. The script commits the version bump, builds the signed arm64 dmg and zip, and runs the egress guard.
4. It prints a `git push` and a `gh release create` command. Review, then run them yourself. The script never pushes or publishes.

The script picks the first non-revoked `Apple Development` identity in the keychain.
Set `T4_MAC_SIGN_IDENTITY` (SHA-1 hash or name) to choose one.
Use the hash when the keychain holds a revoked twin with the same name: the name is ambiguous to `codesign`.

To build without the script, run `T4_MAC_SIGN_IDENTITY=<hash> pnpm run dist:desktop:dmg:arm64`.
Without the variable, the build is ad-hoc signed and cannot be updated in place.

## Update feed

`T3CODE_DESKTOP_UPDATE_REPOSITORY=owner/repo` at build time sets the feed baked into `app-update.yml` and the repo in the printed `gh` command.
The default is `seanx10m/t4`.

A private repo is a problem: electron-updater reads releases anonymously and cannot see a private repo's assets.
Do not embed a token in the app.
Publish releases to a public release-only repo (for example `seanx10m/t4-releases`) and build with `T3CODE_DESKTOP_UPDATE_REPOSITORY=seanx10m/t4-releases`.
Release assets contain only compiled app code, but check that before making them public.

## Signing limits

- Squirrel.Mac needs the new app's signature to satisfy the running app's designated requirement. T4's requirement is the bundle id `com.seanx10m.t4` plus the leaf certificate's common name, so every build signed by the same Apple Development certificate updates cleanly.
- Renewing or replacing the certificate with a different common name breaks in-place updates once. Install that build manually from the dmg.
- Hardened runtime is on. There is no notarization (that needs a Developer ID), so a downloaded dmg is flagged by Gatekeeper on first open. Installs through the updater are not.
- A build signed with an ad-hoc signature (every build before this) cannot update to a signed build. Install the first signed build manually.

## What an update install does

- Updates are never automatic: download and install both wait for the user (auto download and install-on-quit are off).
- Install stops local backends and SSH tunnels, then relaunches the app. It does not wait for turns to finish.
- Running turns are cancelled by the shutdown. With `continueThreadsAfterServerUpdate` (on by default), startup recovery marks them cut short and sends a "continue where you left off" prompt, so threads resume.
