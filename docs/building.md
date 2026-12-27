# Build and test Glyphra

[Home](../README.md) · [User guide](guide.md) · [Contributing](../CONTRIBUTING.md)

## Prerequisites

Use Git, Node.js 24, npm 11 and stable Rust with Cargo. Follow the [Tauri 2 prerequisites](https://v2.tauri.app/start/prerequisites/) for the target operating system. Downloading dependencies requires a network connection or prepopulated caches. The installed editor works offline.

On Ubuntu, start with the following native build dependencies. Package availability varies by distribution.

```sh
sudo apt update
sudo apt install build-essential pkg-config curl wget file libssl-dev libwebkit2gtk-4.1-dev libayatana-appindicator3-dev librsvg2-dev libxdo-dev
```

From the repository root, install the locked JavaScript dependencies.

```sh
npm ci --ignore-scripts
```

## Run locally

- `npm run dev` builds the frontend and starts the desktop application through Tauri. Restart to pick up changes to the bundled frontend.
- `npm run dev:web` starts the optional browser harness for frontend work. Browser permissions and file downloads differ from the native application.
- `npm run build` type-checks TypeScript and generates the frontend in `dist/`. Packaging the desktop executable is a separate step.

To build and run the Linux debug executable without installing a package, use

```sh
npm run build
cargo build --manifest-path src-tauri/Cargo.toml --locked --features tauri/custom-protocol
./src-tauri/target/debug/glyphra
```

GTK 3 and WebKitGTK 4.1 must be available on the host. A missing shared library error usually names the runtime that needs to be installed.

## Standalone packages

### Linux

```sh
npm run installer:linux
ls src-tauri/target/release/bundle/deb/
```

On an x86-64 Debian or Ubuntu host, install the 0.3.0 build with

```sh
sudo apt install ./src-tauri/target/release/bundle/deb/Glyphra_0.3.0_amd64.deb
```

Launch **Glyphra** from Applications or run `glyphra`. To remove the package, use `sudo apt remove glyphra`. The Linux application and native exports were exercised under virtual X11 on Ubuntu 22.04. Clean system installation and removal still need verification.

### Windows

Use a Windows host with the Microsoft C++ build tools, the Rust MSVC toolchain and WebView2. Run `npm run installer:windows`. The NSIS installer is generated under `src-tauri/target/release/bundle/nsis/`. The configuration assumes an existing WebView2 runtime. Windows packaging and installation remain unverified.

### Android

Configure the Android SDK, NDK, JDK and environment variables described in the Tauri prerequisites. From a clean checkout run

```sh
rustup target add aarch64-linux-android
npm run tauri -- android init --ci --skip-targets-install
npm run tauri -- icon src-tauri/glyphra.svg
npm run installer:android
```

Look for the ARM64 debug APK under `src-tauri/gen/android/app/build/outputs/apk/`. Generated platform files are ignored. Android currently requests a new document for each save. Device behavior, persistent storage grants and release signing are pending.

The [manual installer workflow](../.github/workflows/installers.yml) defines separate jobs for each target. Generated packages are excluded from Git. Treat development builds as unsigned previews.

## Run checks

```sh
npm test
npm run build
cargo test --locked --release --lib --test workspace --features tauri/custom-protocol --manifest-path src-tauri/Cargo.toml
npx playwright install chromium
npm run e2e
```

The browser tests use the production frontend and a loopback preview server on port 4173. Set `CHROME` to an existing Chrome executable to use that browser instead of installing Chromium. On Linux, `npx playwright install --with-deps chromium` also installs required system libraries.

For file-related changes, use a temporary copy of a document. Test UTF-8 with and without a BOM, CRLF and LF, trailing spaces, a missing final newline and a conflicting external edit. Check the original file bytes after a canceled or failed save.
