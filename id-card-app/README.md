# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `oxlint-tsgolint` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.

## License activation (desktop)

The app requires an active WhizPoint ID license before the workspace opens.
On first launch it asks for the `WID-XXXX-XXXX-XXXX-XXXX` key from the purchase
receipt and binds that key to this PC's machine ID (Windows `MachineGuid`).

- Online activation and validation call `https://api.whizpoint.app` by default.
  Override for staging/local development with
  `WHIZPOINT_LICENSE_API=http://localhost:3000`.
- The server returns a short-lived Ed25519 lease (default 7 days) signed with a
  private key that never ships in the app. The app verifies it with
  `electron/licensePublicKey.ts`, so it keeps working offline until the lease
  expires.
- Revoked licenses, suspended accounts, released seats and system-clock
  rollbacks lock the workspace; reconnecting refreshes the lease.
- License state lives in `C:\ProgramData\whizid\database\license.json` and is
  bound to the machine ID, so copying the installer or this file to another PC
  does not transfer the license.
- `WHIZPOINT_LICENSE_DEV_BYPASS=1` bypasses activation for local development
  builds only. Never enable it for a distributed installer.

Operators can release a seat from the website (Account → Licenses & downloads)
or from **Settings → License & Activation** in the app.
