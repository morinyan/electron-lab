<div align="center">
  <img src="public/logo.svg" width="80" alt="Electron Lab logo" />
  <h1>Electron Lab</h1>
  <p>A hands-on desktop development classroom. Explore native capabilities, read their implementation, and build a complete Electron application.</p>
  <p><a href="README.md">简体中文</a> · English</p>
  <p><a href="https://github.com/morinyan/electron-lab/releases">Download</a> · <a href="CONTRIBUTING.md">Contribute</a> · <a href="docs/GITHUB_RELEASES.md">Release guide</a> · <a href="docs/SIGNING.md">Signing and installation</a></p>
</div>

![Electron Lab workspace](docs/assets/overview.png)

## Learn by doing

Electron Lab contains **70 lessons, 10 capability categories, and 4 learning paths**. Each lesson explains its use case, process boundary, core implementation, steps, pitfalls, exercise, and official references. The application itself provides working examples of common desktop engineering patterns.

It is intended for developers familiar with JavaScript / TypeScript and basic frontend development. The UI and detailed lessons currently use Simplified Chinese; English translations are welcome.

The project covers major modern Electron modules and common desktop workflows. It does not claim to implement every API method, hardware feature, or platform combination. Interactive labs, conditional capabilities, engineering tasks, and extension examples are labeled separately.

## Run from source

Use Node.js 24 LTS and npm. Node.js 22.12 or newer is supported; .nvmrc provides the recommended version.

```sh
git clone https://github.com/morinyan/electron-lab.git
cd electron-lab
npm ci
npm run electron:install
npm run hybrid:prepare
npm run dev
```

The Electron runtime is downloaded on demand and verified using its bundled checksums. electron:install downloads it before development starts. A trusted ELECTRON_MIRROR can be supplied when the official download is unreachable; verification remains enabled.

npm run dev starts the real desktop client with renderer hot reload. npm run dev:web offers a browser preview; native operations explicitly require Electron.

hybrid:prepare compiles the genuine WAT module and the current platform's C++ Node-API addon using official Electron headers. Install the platform C/C++ build toolchain first. Python, FFmpeg and Ollama use existing local runtimes and report missing requirements explicitly.

## Business scenario map and practical labs

The current source includes **42 desktop product scenarios, 130 deduplicated features, 466 scenario–feature relationships and 10 practical labs**, supported by 34 primary documentation sources. Open “业务场景地图” in the sidebar to browse the scenario table, feature table and relationship table. Search and filters, comparison of up to eight scenarios, feature details, source references, CSV exports and a full JSON export share one catalog.

![Business scenario map](docs/assets/business-map.png)

The product families cover office and knowledge work, communication, design and creation, media and reading, development and data, intelligence and language, files and transfer, and system utilities. Features are labeled by the scope of this project: existing capability, representative lab, conditional integration or implementation guide. See the [business scenario guide](docs/BUSINESS_SCENARIOS.md) for the full tables, research and tutorials.

Open “业务实战” to use the quotation spreadsheet, two-window chat, calendar with ICS export, text editor with version history, restricted document browser with bookmarks, Canvas drawing and image editing, local media playlist, memory game, diagnostic terminal and approved local Agent workflow. Each lab connects a product task to its state, Electron boundary, implementation steps and verification goals.

Chat is a real local IPC relay with offline replay and receipts. Reminders require an explicit action and run only during the current application/window lifetime. The terminal offers four read-only diagnostics; the Agent executes a fixed, reviewed three-step workflow that creates a real note. Remote collaboration, general PTY sessions and model-driven planning are further integration work described in the catalog. The published v1.0.2 predates these business and hybrid additions; run the current source to try them.

## Hybrid technology labs

The current source adds a “技术融合” page with **15 integration routes and 7 practical labs**. The published v1.0.2 predates these changes; run the current source to try them. C++ / Node-API, WebAssembly, SQLite / FTS5 and GPU labs provide real implementations. Python text analysis, FFmpeg audio generation and an Ollama client use optional local runtimes. Each route explains use cases, communication, implementation steps, source files and limitations.

Rust, Go, .NET, Swift, ONNX / TensorFlow.js, WebRTC / devices, OAuth / synchronization and plugins are documented integration routes. They are explicitly separated from implemented labs. See the [hybrid technology guide](docs/HYBRID_TECHNOLOGIES.md) for the feature comparison and tutorials.

## Download an installer

Download the [latest stable release, v1.0.2](https://github.com/morinyan/electron-lab/releases/tag/v1.0.2), selecting an installer matching your operating system and architecture. If you already have [v1.0.1](https://github.com/morinyan/electron-lab/releases/tag/v1.0.1) installed, check for the new version in the application's release/update panel to try **v1.0.1 → v1.0.2**. GitHub's source archive contains source code rather than a desktop installer.

Select “检查真实更新” (check for real updates) and confirm that the target is 1.0.2. On macOS, open the Release page from the update panel, download and verify the matching DMG / ZIP, quit the application, replace the `.app` at its existing location, and reopen it. Windows NSIS and a running Linux AppImage require separate download and installation confirmation; wait for verification to finish before selecting “安装并重启” (install and restart). Check the new version and retained local data after restarting.

Each public release includes real GitHub OIDC / Sigstore provenance signatures, checksums and update metadata. The [installation and upgrade guide](docs/UPGRADE_TEST.md) preserves the historical 1.0.0 → 1.0.1 verification and macOS arm64 data-retention test, including notes, tasks, progress and settings. Use the same steps to check local data and record results after upgrading to v1.0.2.

| Platform          | Default artifact        | Default update path                                      |
| ----------------- | ----------------------- | -------------------------------------------------------- |
| macOS arm64 / x64 | Ad hoc signed DMG / ZIP | Open the Release, download, quit and replace the app     |
| Windows x64       | Unsigned NSIS EXE       | Download, verify, and install after confirmation         |
| Linux x64 / arm64 | AppImage                | Confirm download and installation in the actual AppImage |
| Linux x64 / arm64 | DEB                     | Download and install using the package manager           |

The default build requires no additional Apple or Microsoft developer account or commercial signing certificate. This does **not** guarantee warning-free installation. Gatekeeper, SmartScreen, Smart App Control, enterprise policies, runtime libraries, and filesystem permissions still apply. See the [official-source research](docs/SIGNING.md) before installing or distributing a build.

An ad hoc macOS signature is not a Developer ID identity or notarization. The default macOS client uses manual updates. A separate, explicitly configured signed and notarized release can enable the native automatic installation path.

## Capabilities

- Process lifecycle, isolated preload, contextBridge, controlled IPC, and single-instance handling.
- Native menus, dialogs, multi-window behavior, modal / frameless / transparent windows, and WebContentsView.
- Notifications, tray / Dock / taskbar, shortcuts, themes, displays, deep links, and login items.
- Notes, tasks, atomic persistence, authorized file operations, drag and drop, watchers, backups, clipboard, and encrypted storage.
- Isolated sessions, cookies, networking, downloads, permissions, find / zoom, printing, PDF, and screenshots.
- Camera preview and screen recording, plus conditional USB / HID / Bluetooth / serial examples.
- Worker threads, utility processes, metrics, tracing, local logs, and real renderer crash recovery.
- ASAR, security fuses, cross-platform installers, GitHub Actions, Releases, and update flows.

The workspace includes lesson search, bookmarks, progress, Markdown notes, tasks, files, windows, events, diagnostics, updates, and settings. See the [capability map](docs/CAPABILITIES.md) for actual implementation and external requirements. Simulated updates remain clearly labeled and never install software.

## Follow the implementation

| Source                       | Responsibility                                                 |
| ---------------------------- | -------------------------------------------------------------- |
| src/App.tsx                  | Application shell, navigation, search, and independent windows |
| src/data/curriculum.ts       | Lessons and recommended paths                                  |
| shared/contracts.ts          | Bridge types, action allowlist, and workspace model            |
| electron/preload.ts          | Isolated contextBridge and event subscription                  |
| electron/main.ts             | Startup, windows, safe app protocol, and IPC dispatch          |
| electron/core.ts / native.ts | Core desktop and system capabilities                           |
| electron/store.ts            | Validation, serialized transactions, and atomic writes         |
| electron/updater.ts          | Real / simulated updates and platform installation policy      |
| .github/workflows            | Checks, platform builds, and draft release creation            |

Read the [architecture guide](docs/ARCHITECTURE.md) for the full UI → preload → main → operating system flow and resource cleanup.

## Releases and updates

The default provider is the public morinyan/electron-lab GitHub Releases repository. No login or embedded token is required in the client. A non-empty custom feed in Settings selects the generic provider; clearing it restores GitHub.

Official releases also include free GitHub OIDC / Sigstore provenance signatures for installers, update metadata, and checksum assets. Download provenance.sigstore.json and verify it with gh attestation verify, restricting the repository, workflow, source tag, and digest. This authenticates the build source and does not replace operating-system signing certificates. See [FREE_SIGNING](docs/FREE_SIGNING.md).

Only public stable releases are selected. Missing releases, assets, and metadata are reported rather than treated as successful updates. Automatic startup checking is opt-in; download and installation require separate confirmation.

The release workflow builds macOS arm64 / x64, Windows x64, and Linux x64 / arm64 on matching hosted runners. It validates artifacts, hashes, versions, and update metadata, uploads read-only preview installers for PRs, and creates a **draft** GitHub Release only for tag/manual release runs. A maintainer reviews and publishes it. Pull requests do not receive publishing or signing secrets.

See [GitHub Releases](docs/GITHUB_RELEASES.md) for matching version tags, first-release setup, optional signing, and failure recovery. Fork maintainers must update repository identity and links so their builds query their own releases.

## Development checks

```sh
npm run check
npm run build
npm run format:check
npm run test:e2e
npm run pack
```

Additional commands: test:ui for workspace interaction, test:package for the macOS packaged client, dist:mac / dist:win / dist:linux for local installers, and update:server for a loopback-only teaching feed. Cloud builds do not replace real installation, permissions, devices, and upgrade testing.

## Local data and security

Development data lives in the ignored .runtime directory or ELECTRON_LAB_DATA_DIR. Packaged builds use the operating system's userData location. Notes, tasks, and progress remain local; logs and crash records are not automatically uploaded.

Notes are merged by ID inside main-process transactions. Edits to different documents are preserved across windows; late saves to deleted notes are rejected. Simultaneous edits to the same note remain last-write-wins rather than real-time collaboration.

Media experiments require explicit permission and do not upload recordings. Update checks and network labs contact their configured services. Review exported diagnostic data before sharing it.

Use [SECURITY.md](SECURITY.md) for vulnerability reporting. See [verification records](docs/VERIFICATION.md) for tested platforms and limits.

## Contributing and license

Contributions to lessons, bugs, accessibility, platform testing, and translations are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) and the [Code of Conduct](CODE_OF_CONDUCT.md). Report reproducible issues through [GitHub Issues](https://github.com/morinyan/electron-lab/issues).

Licensed under [MIT](LICENSE). Dependencies and third-party material retain their own licenses and attribution. private:true in package.json prevents accidental npm publication; it does not restrict the open-source license or GitHub distribution.
