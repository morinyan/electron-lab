<div align="center">
  <img src="public/logo.svg" width="80" alt="Electron Lab logo" />
  <h1>Electron Lab</h1>
  <p>An open-source desktop classroom: learn Electron APIs, integrate other technologies, and build around real product tasks.</p>
  <p>
    <a href="https://github.com/morinyan/electron-lab/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/morinyan/electron-lab/actions/workflows/ci.yml/badge.svg" /></a>
    <a href="https://github.com/morinyan/electron-lab/releases"><img alt="GitHub Release" src="https://img.shields.io/github/v/release/morinyan/electron-lab" /></a>
    <a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/license-MIT-green.svg" /></a>
    <img alt="Electron 45" src="https://img.shields.io/badge/Electron-45-47848f.svg" />
  </p>
  <p><a href="README.md">简体中文</a> · English</p>
  <p><a href="https://github.com/morinyan/electron-lab/releases/latest">Download</a> · <a href="docs/README.md">Documentation</a> · <a href="docs/BUSINESS_SCENARIOS.md">Business map</a> · <a href="docs/HYBRID_TECHNOLOGIES.md">Integrations</a> · <a href="docs/DESKTOP_PRODUCTS.md">Company products</a> · <a href="CONTRIBUTING.md">Contribute</a></p>
</div>

![Electron Lab learning workspace](docs/assets/overview.png)

## Contents

- [About the project](#about-the-project)
- [Quick start](#quick-start)
- [Application pages](#application-pages)
- [Electron learning paths](#electron-learning-paths)
- [Business scenario map](#business-scenario-map)
- [Ten practical business labs](#ten-practical-business-labs)
- [Hybrid technology integrations](#hybrid-technology-integrations)
- [Company desktop product library](#company-desktop-product-library)
- [Architecture and source map](#architecture-and-source-map)
- [Development commands](#development-commands)
- [Testing and verification](#testing-and-verification)
- [Packaging, releases and updates](#packaging-releases-and-updates)
- [Configuration, data and privacy](#configuration-data-and-privacy)
- [Documentation index](#documentation-index)
- [Troubleshooting](#troubleshooting)
- [Contributing, support and license](#contributing-support-and-license)

## About the project

Moving a web interface to the desktop introduces process boundaries, native windows, system integration, local persistence, permissions, recovery, installers and upgrades. Electron Lab puts those concerns in one usable application: run an experiment, inspect its result and source, then extend a focused example.

**[Version 1.2.0](https://github.com/morinyan/electron-lab/releases/tag/v1.2.0) is now publicly available as the latest stable release**, adding the Chinese and US company desktop product library and combining four learning entry points with the original local workspace and release/update workflow:

| Entry point           | Contents                                                                                  | What you learn                                                                          |
| --------------------- | ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Electron capabilities | **70 lessons, 10 categories, 4 recommended paths**                                        | Which API performs the operation, in which process, with which permissions?             |
| Hybrid technologies   | **15 integration routes, 7 implemented or conditional experiment groups**                 | How do databases, native algorithms, media tools and model services work with Electron? |
| Business scenarios    | **42 product scenarios, 130 deduplicated features, 466 relationships, 10 practical labs** | What must a user accomplish, and which reusable features support that goal?             |
| Company products      | **113 company groups, 278 product records, 263 sources**                                  | How do real product features, platforms and technical evidence relate to these labs?    |

The **company desktop product library** is included in v1.2.0, covering Chinese and US businesses and linking their product needs to the classroom. Browse, filter, compare and export records in the application, or read the complete [research tables](docs/DESKTOP_PRODUCTS.md) directly in the repository.

This version passed **122 Node tests and 27 real Electron tests**, with successful three-platform GitHub CI and installer builds for all five targets. The public release contains 22 attachments; 21 signed subjects and 20 checksum entries were checked, and the checksum list and release manifest passed official `gh attestation verify`. See [Verification](docs/VERIFICATION.md) for dated evidence and platform scope.

The application exposes **143 allowlisted main-process actions**, including **19 business actions**. Renderer-side Canvas, media, game, WASM and GPU examples also show features that can run without additional privileged IPC. Business research includes **34 primary documentation sources**.

These counts describe catalogs and scoped examples, rather than 42 fully implemented products or every Electron API method. Working implementations, environmental conditions, engineering operations and further integration guides are labeled separately. See the [capability matrix](docs/CAPABILITIES.md), [business research](docs/BUSINESS_SCENARIOS.md) and [changelog](CHANGELOG.md).

The project is for frontend developers familiar with JavaScript/TypeScript, developers evaluating Electron for a product, and contributors who want traceable examples of desktop engineering. Basic React knowledge helps with the interface. The UI, lessons and most detailed guides currently use Simplified Chinese; this README supplies a complete English entry point. Translations and accessibility contributions are welcome.

## Quick start

### Download an installer

Open the [latest public stable Release](https://github.com/morinyan/electron-lab/releases/latest) and select an installer matching your OS and CPU architecture. Version **v1.2.0** contains the company product library alongside the business and hybrid classrooms described here. GitHub's automatic “Source code” archives contain source, not a desktop installer. Main may contain changes beyond a public release tag; consult the release entry for the actual downloadable version.

| System  | Architecture                    | Artifact   | Installation and update path                                                                                             |
| ------- | ------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------ |
| macOS   | Apple Silicon arm64 / Intel x64 | DMG or ZIP | Install the matching app. Default updates open the Release; quit and replace the existing `.app`.                        |
| Windows | x64                             | NSIS EXE   | Current-user installer; separately confirm download, verification and installation for app updates.                      |
| Linux   | x64 / arm64                     | AppImage   | Make executable and run with the required system libraries. In-app installation applies to a running, writable AppImage. |
| Linux   | x64 / arm64                     | DEB        | Install and update with the system package manager.                                                                      |

Default distribution uses an ad hoc macOS signature, an unsigned Windows installer, and Linux packages without a commercial release certificate. Gatekeeper, SmartScreen/Smart App Control, enterprise policies and filesystem permissions still apply. Follow [Signing and installation](docs/SIGNING.md); checksums and provenance do not replace operating-system trust decisions.

### Run from source

Use **Node.js 24 LTS and npm**; Node.js **22.12 or newer** is supported. [.nvmrc](.nvmrc) selects the recommended major version. The full native build needs Python 3 for node-gyp and the platform's C/C++ tools. This build-time Python requirement is separate from the optional Python text-analysis feature.

```sh
git clone https://github.com/morinyan/electron-lab.git
cd electron-lab
npm ci
npm run electron:install
npm run hybrid:prepare
npm run dev
```

`electron:install` downloads Electron's desktop runtime with its bundled verification; a first development launch can also trigger that download. `hybrid:prepare` compiles the real WAT module and the current platform's C++ Node-API addon. `dev` starts the desktop application with renderer hot reload; main-process changes need a restart.

The main stack is Electron 45, React 19, TypeScript, Vite/electron-vite and electron-builder. [package.json](package.json) and [package-lock.json](package-lock.json) record exact dependencies; use `npm ci` for the locked graph. Electron's embedded Node is separate from your development Node version.

| Requirement                                                                          | Needed for                                              | Preparation                                                                               |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Node.js/npm                                                                          | Development, checking and building                      | Use the supported version above.                                                          |
| Electron runtime                                                                     | Native application and E2E tests                        | Run `npm run electron:install`.                                                           |
| Python 3 available to node-gyp                                                       | Building the C++ Node-API addon                         | Required by the build toolchain, separately from optional runtime experiments.            |
| macOS Command Line Tools, Linux C/C++ tools or Windows Visual Studio C++ build tools | Native addon and complete packages                      | Prepare before `hybrid:prepare`.                                                          |
| Existing Python runtime                                                              | Optional fixed JSON text-analysis experiment            | Detected locally; not installed or bundled by the app.                                    |
| Existing FFmpeg **and ffprobe**                                                      | Optional audio generation/probing                       | Both are required; not downloaded by the app.                                             |
| Existing Ollama service and local model                                              | Optional detection and text generation                  | Start your own service with an already installed model; the app does not download models. |
| OS permissions/devices                                                               | Camera, microphone, recording, USB/HID/Bluetooth/serial | Authorize only what the chosen experiment needs.                                          |

For a browser-only classroom preview:

```sh
npm run dev:web
```

Open `http://127.0.0.1:5173`. Spreadsheet calculation, text interaction, Canvas, local playback and the game can run there. Native windows, IPC, business persistence, installers and updates require Electron and are explicitly identified as such.

### A first learning session

1. Open “能力实验室” and try application/process information, a child window and a native dialog.
2. Edit a note in “学习笔记”, restart the app and verify persistence.
3. Open “业务场景地图”, select instant messaging and inspect its core features.
4. Enter the chat lab, join Alice, open/join Bob, send a message and mark it read.
5. Open “技术融合”, index saved notes with SQLite, then compare the same numbers in C++ and WASM.

Observe visible behavior, results, events, failures and resource cleanup before following the referenced code.

## Application pages

The application contains **15 main pages**. The company product library joins the classroom in v1.2.0.

| UI entry                          | What you can do                                                                                                       |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| 学习概览 — Learning overview      | Review progress and recommended paths.                                                                                |
| 能力实验室 — Capability classroom | Search lessons, read principles/code, experiment, bookmark and record completion.                                     |
| 技术融合 — Hybrid technologies    | Compare integration routes, detect conditions and run backend/renderer experiments.                                   |
| 业务场景地图 — Business map       | Browse three catalogs, filter relationships, compare scenarios and export data.                                       |
| 业务实战 — Business labs          | Operate ten examples with purpose, outputs, implementation steps and boundaries.                                      |
| 企业产品库 — Company products     | Research Chinese/US desktop products, inspect technical evidence, compare up to four products and export the catalog. |
| 学习笔记 — Notes                  | Create, edit, preview, categorize and export local notes; open an independent note window.                            |
| 任务清单 — Tasks                  | Create tasks and manage completion.                                                                                   |
| 文件工作台 — Files                | Authorize file reads/writes, import/export and observe changes.                                                       |
| 窗口管理 — Windows                | Explore window types, actions, bounds and communication.                                                              |
| 系统与桌面 — System/desktop       | Notifications, tray, Dock/taskbar, themes, shortcuts, displays and native integrations.                               |
| 事件监视器 — Events               | Inspect structured events; chat bodies use directed delivery rather than public broadcast.                            |
| 发布与更新 — Releases/updates     | Inspect installed/discovered versions, real checks and the labeled simulation.                                        |
| 诊断与日志 — Diagnostics/logs     | Inspect processes, local logs, traces and an isolated crash/recovery experiment.                                      |
| 偏好设置 — Settings               | Theme, font size, notifications/tray, shortcut, startup and update-check preferences.                                 |

**Cmd/Ctrl+K** opens the command palette; `/` does so outside an input. **Escape** closes the palette/result panel and can close the remote document view. Native menus and shortcuts provide other desktop entry points. The configurable global shortcut defaults to `CommandOrControl+Shift+L`; conflicts/platform conditions are reported.

## Electron learning paths

Every lesson includes purpose, APIs, process explanation, core code, operation steps, pitfalls, an exercise and an official source. Modern patterns include `WebContentsView`, isolated `contextBridge`, `webUtils` and explicit permission handling.

| Category                | Representative subjects                                                                                               |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Fundamentals/processes  | Lifecycle, main/renderer/preload, secure IPC, single instance and events.                                             |
| Windows/UI              | BrowserWindow, multiple/modal/frameless/transparent windows, menus, dialogs and remote views.                         |
| System/desktop          | Notifications, tray/status bar, Dock/taskbar, shortcuts, themes, displays, deep links, login items and accessibility. |
| Files/data              | Notes, atomic writes, file grants, drag/drop, watchers, backups, clipboard and safeStorage.                           |
| Networking/browsers     | Sessions/cookies, permissions/requests, bounded networking/downloads, find/zoom, printing/PDF.                        |
| Media/devices           | Screenshots, camera/recording, authorization and USB/HID/Bluetooth/serial examples.                                   |
| Performance/diagnostics | Worker/Utility processes, cancellation, metrics, tracing, logs and real renderer recovery.                            |
| Build/distribution      | Resources, ASAR/Fuses, native compatibility, installers, CI and update state.                                         |
| Security/permissions    | Sandbox/isolation, CSP, sender/payload checks, navigation and content protection.                                     |
| Advanced integration    | Native tabs, sharing/Touch Bar, service workers, store/Push/local Prompt API and CDP concepts.                        |

Coverage labels distinguish **interactive** implementations, **conditional** environmental requirements, **engineering** work in the project/CI, and **extension** code/exercises needing further integration. Devices, stores and external services are not simulated as successful integrations.

| Recommended path                | Focus                                                                                               |
| ------------------------------- | --------------------------------------------------------------------------------------------------- |
| 从网页走进桌面 — Web to desktop | Lifecycle → processes → bridge/IPC → windows → menu/dialog → local notes.                           |
| 常用桌面能力 — Daily desktop    | Multiple/modal/frameless windows → notifications/tray → Dock/taskbar → shortcut/theme → deep links. |
| 走向正式发布 — Production       | Security/permissions → logs/recovery → Utility process → packaging/signing → updates/CI.            |
| 进阶实验路线 — Advanced         | Views/sessions → media/devices → tracing → platform services.                                       |

The exact lists are in [curriculum.ts](src/data/curriculum.ts). See the [capability matrix](docs/CAPABILITIES.md) for the detailed coverage and requirements.

![Electron lesson with code and operation steps](docs/assets/lesson.png)

## Business scenario map

![Business scenario map](docs/assets/business-map.png)

Start with what the user wants to achieve, then examine features and implementation choices. An editor, messaging client or meeting application combines several reusable capabilities.

| Table                  | Row content                                                                                                     |
| ---------------------- | --------------------------------------------------------------------------------------------------------------- |
| Scenario table         | Product purpose, users, typical journey, constraints, reference products and labs.                              |
| Feature table          | Stable ID, meaning, implementation flow, acceptance goals, current scope and code/course/technology references. |
| Scenario–feature table | Many-to-many relationship and role: core, supporting or advanced.                                               |

Eight families cover office/knowledge, communication/collaboration, design/creation, media/reading, development/data, intelligence/language, files/transfer, and system/security. The 42 scenarios include office suites, spreadsheets, IM/meetings/email, calendar/tasks/notes/PDF, editors/terminals/browsers/databases/API tools, images/painting/vector/whiteboards, video/music/editing/media libraries, CAD/3D/games/game creation, Agents, file/archive/download/sync tools, remote desktop/maintenance/security/passwords, OCR/translation/launchers/GIS, education/finance/e-books and live recording/streaming.

Search by product, feature, purpose or flow. Filter categories, scenarios, features, scope and role. Compare **up to eight scenarios** in a matrix, then click a feature for its flow, acceptance conditions, related lesson, exact technology route and GitHub source.

“导出筛选表” exports all filtered rows across pages as CSV, or the selected matrix columns. “全量 JSON” includes scenarios, features, mappings, groups, sources and lab definitions. Native saving preserves cancellation/error feedback. CSV text is escaped and protected against accidental formula interpretation.

| Scope                   | Count | Meaning                                                                                   |
| ----------------------- | ----- | ----------------------------------------------------------------------------------------- |
| Existing capability     | 30    | Reuses a scoped original application implementation.                                      |
| Representative lab      | 22    | Implemented in one of the ten business labs.                                              |
| Conditional integration | 16    | Needs a platform, permission, device, tool or service; description defines current scope. |
| Implementation guide    | 62    | Requirements, design and steps for further work.                                          |

Roles describe product importance; scope labels describe existing code. A full remote meeting service, general browser or professional editor needs additional engines, protocols and domain rules. The [complete three-table research](docs/BUSINESS_SCENARIOS.md) includes **34 primary sources**, teaching flows and acceptance targets; industry-specific requirements can extend the catalog.

## Ten practical business labs

![Quotation spreadsheet experiment](docs/assets/business-labs.png)

Each “业务实战” tab provides a business purpose, actual output, five teaching steps, code entry and current boundaries.

| Lab                   | Implemented workflow                                                                          | Learning focus and boundary                                                                                                    |
| --------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Quotation spreadsheet | 5×6 grid; arithmetic/references/SUM/AVG; errors, revision saving and computed CSV.            | Safe recursive parser, dependencies, draft/save/conflict. No JS evaluation, XLSX, macros or large sheets.                      |
| Two-window messaging  | Alice/Bob, offline queue, retry deduplication, delivered/read receipts and durable history.   | Identity, directed IPC and monotonic states. Local app relay; no remote accounts/server, groups or E2EE.                       |
| Calendar              | Event CRUD, time validation, explicit current-run reminder and real ICS export.               | UTC/UID, RFC5545 escaping/folding, revision/timer ownership. No recurrence, CalDAV or reminders after app/window closes.       |
| Text editor           | Find/replace, undo/redo, saving and bounded version-history restoration.                      | Revision checks; historic text becomes a new draft. No LSP, IDE or collaborative document engine.                              |
| Document browser      | Allowlisted official HTTPS in an isolated view; persistent bookmarks.                         | WebContentsView and remote/local privileges. Single document view, not a general browser product.                              |
| Drawing/image editing | Pointer/color/width; PNG/JPEG import; resize/crop/rotate/grayscale; undo/redo and PNG output. | Canvas coordinates/pixels, up to 20 snapshots, 5 MB input. No layers, PSD or vector editor.                                    |
| Audio/video player    | Local playlist, play/pause/seek/speed/volume/single-item loop; two-second PCM WAV sample.     | HTMLMediaElement, Blob URL ownership/codec errors. Current-page playlist; up to 20 files, 200 MB each; no editing/transcoding. |
| Memory game           | 12 cards/six pairs, moves, completion, keyboard input and restart.                            | Deterministic rules, input locking and timer cleanup. Local DOM game; no multiplayer/physics/server saves.                     |
| Diagnostic terminal   | help/version/date/list-workspace, bounded output/exit status and cancellation.                | Fixed subprocess recipes and owner cancellation. Four read-only commands; no arbitrary shell/PTY/SSH/cleanup.                  |
| Approved local Agent  | Review fixed three-step plan, approve, create a real learning note, inspect/cancel.           | Plan ownership/expiry, explicit approval and single execution. Deterministic workflow; no LLM/MCP/remote tools.                |

Useful exercises:

- **Quotation:** change B2 from 49 to 50; D2 should become 100 and F2 90. Try `=F9`, divide by zero and self-reference; save, restart and inspect CSV.
- **Messaging:** join Alice, open/join Bob, send/read, close Bob, send again and rejoin. Observe queued → delivered → read; retries reuse the same client ID.
- **Calendar/editor:** modify a scheduled event and inspect its stable ICS UID. Save two text revisions, restore the first as a draft, then save a new revision.
- **Canvas/media/game:** export visible PNG pixels, play the generated WAV and complete six pairs; inspect renderer state and resource release.
- **Terminal/Agent:** compare valid/unknown diagnostics. Cancel a plan, create another, explicitly approve and check that one real note is added.

Business data is independent of the original workspace. A window must join a peer before receiving chat bodies; they are not publicly broadcast. Calendar reminders need explicit enabling and global notification permission, and remain tied to the current window/run. The Agent approval step does not authorize arbitrary model output.

See [business backend teaching](docs/business/BACKEND_LABS.md) for contracts, persistence, ICS, messaging, subprocesses and approval, and [business scenarios](docs/BUSINESS_SCENARIOS.md) for all detailed workflows/failures.

## Hybrid technology integrations

“技术融合” compares implementation choices when Electron/Web/Node alone is insufficient. Each route includes use cases, communication boundaries, setup, sources, failure handling and exercises.

| Route                      | Current implementation                                                                    | Typical uses                                              |
| -------------------------- | ----------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| SQLite/FTS5                | Bundled Utility index/search over saved notes, English and short Chinese/literal queries. | Offline knowledge, history, caches and search.            |
| C++/Node-API               | Bundled platform addon in a separate Utility process; statistics checked against JS.      | Native algorithms, SDKs, hardware and media libraries.    |
| WebAssembly                | Bundled genuine main/renderer module with bounded linear memory.                          | Portable algorithms, parsing, compression and images.     |
| WebGL2/WebGPU              | Real renderer shader/pixel readback; actual adapter detection.                            | Rendering, filters, 3D and GPU backend selection.         |
| Python JSON sidecar        | Optional existing runtime, fixed UTF-8 JSON text analysis.                                | OCR, documents, science and data processing.              |
| FFmpeg/ffprobe             | Optional tools; generate WAV, probe actual metadata and play.                             | Encoding, thumbnails, waveform/transcoding pipelines.     |
| Ollama                     | Optional local service/model detection and bounded generation.                            | Local writing, summaries and text processing.             |
| Rust/napi-rs               | Node-API/fixed helper guide.                                                              | Parsing, compression, indexing and Rust libraries.        |
| Go                         | Fixed JSON helper guide.                                                                  | Concurrency, protocols and scanning.                      |
| .NET/C#                    | Helper/controlled IPC guide.                                                              | Windows enterprise SDKs, COM/platform services.           |
| Swift/Objective-C          | System bridge/signed-helper guide.                                                        | macOS SDKs, media and security.                           |
| ONNX Runtime/TensorFlow.js | Model/preprocessing/backend guide.                                                        | OCR, vision, audio, embeddings and inference.             |
| WebRTC/devices             | Guide; original lessons expose media permissions/sources.                                 | Calls, screen sharing and USB/serial/Bluetooth equipment. |
| OAuth PKCE/offline sync    | Guide needing your provider/backend/conflict policy.                                      | Identity, shared documents, cross-device data.            |
| Controlled plugins         | Manifest/permission/lifecycle guide.                                                      | Export formats, workflows and product extensions.         |

The catalog has **4 bundled, 3 optional and 8 guide routes**. Missing runtimes/devices/models produce explicit results. SQLite is an index over saved notes, not semantic retrieval; GPU adapter detection is not model inference; C++/WASM measurements do not assume they outperform JavaScript.

Try SQLite → C++/WASM → Python → FFmpeg → GPU → local model as conditions allow. The Agent lab teaches reviewed execution, while Ollama teaches model access; combining them requires a validated tool protocol and permission model. Optional runtimes/models are not bundled: redistributing them changes size, platform, licensing and signing obligations.

Read [Hybrid technologies](docs/HYBRID_TECHNOLOGIES.md) and the focused guides for [helpers](docs/hybrid/MULTILINGUAL_HELPERS.md), [data/media](docs/hybrid/DATA_AND_MEDIA.md), [AI/GPU](docs/hybrid/AI_AND_GPU.md), and [devices/sync/plugins](docs/hybrid/DEVICES_SYNC_PLUGINS.md).

## Company desktop product library

![Chinese and US company desktop product library](docs/assets/desktop-products.png)

Version **v1.2.0** includes “企业产品库”, a browsable research catalog of desktop clients from well-known Chinese and US enterprises. Internet businesses are the priority, with additional software, hardware, industrial, media and financial companies. Use it to compare the tasks behind office suites, messaging clients, creative tools, AI workspaces, developer tools, file utilities, security software, gaming platforms and engineering or trading applications.

The **2026-12-18** research snapshot contains **113 company groups, 278 product records and 263 sources**:

| Coverage      | Company groups | Product records |
| ------------- | -------------- | --------------- |
| China         | 46             | 125             |
| United States | 67             | 153             |
| Total         | **113**        | **278**         |

**41 products have at least one documented technical claim**. Source verification separately records **258 read sources, 4 search leads and 1 unverified source**. These counts describe public research records; they do not claim that complete proprietary stacks, every current version or all installation paths have been verified.

Delivery is labeled for **238 independent desktop app records and 40 suite components**. Status distinguishes **244 available, 23 conditionally available, 1 discontinued and 10 needing further verification**. “Available” means that the recorded official material provides the product or an entry point; installation, login, execution and upgrading still require separate checks.

| Record fields                                      | What they let you study                                                                                           |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Company, country, company type and ownership notes | The operating entity or group behind a product, including acquisitions and cross-border brands.                   |
| Product name, aliases and description              | Public names, renamed products and the user task each product serves.                                             |
| Domain, product type, delivery and status          | Business purpose, independent app versus suite component, and current, conditional or discontinued availability.  |
| Platforms and main features                        | Windows/macOS/Linux scope and the combination of functions that supports the product.                             |
| Technical claims                                   | Shell, language, UI, engine or service, with confidence, supporting sources and platform/version/component scope. |
| Sources and research date                          | Product pages, documentation, engineering posts, public code and release information, with reading status.        |
| Related scenario IDs                               | A route into this project's business map and representative implementation labs.                                  |

Search by company, product, alias, feature or technology. Filter by China/US grouping, company type or company, domain, platform, delivery, product status, specific technology, technical evidence and source verification. Product and company views expose the same catalog from different starting points. Select **up to four products** for a side-by-side comparison; each product detail panel shows feature summaries, individual technical claims, supporting links and related business scenarios. Follow a scenario into the business map to inspect reusable features and the matching labs.

“导出筛选 CSV” exports **every filtered product across all pages**. “完整资料 JSON” exports the full catalog, including companies, products, sources, research date and methodology. CSV cells are quoted and protected against accidental spreadsheet formula interpretation. Native file export requires Electron; browser preview supports browsing, comparison and opening public sources. The catalog queries bundled public records; it does not scan installed applications or require accounts for the researched products.

Company country is a research grouping based on the recorded originating or operating entity, with headquarters and ownership qualifications where relevant. It is not a claim that every engineer, investor, subsidiary or user has that nationality. Subsidiaries and brands can share one group; renamed products use aliases rather than inflating the counts. Windows/macOS/Linux variants are one product record, and suite components are labeled explicitly, so product counts are not counts of unique installers.

Unknown frameworks remain **unknown**. A cross-platform interface does not prove Electron; Chromium/Blink, WebView2, React and WebRTC describe different layers. Official engineering statements and public source support only their stated version, platform, date and component. For example, classic Teams' Electron architecture and newer Windows Teams' WebView2 architecture have separate scopes; Discord Phoenix's Rust early access does not establish every stable client's stack. Source reading status is separate from technical confidence, and an official download link does not prove a successful installation or upgrade.

Read the complete [company, product and source tables](docs/DESKTOP_PRODUCTS.md) without launching the app. To contribute, update the typed records in [shared/desktop-products](shared/desktop-products), preserve stable IDs and primary-source references, then run `npm run docs:products` to regenerate the document snapshot and indexes. The catalog is designed to grow as evidence becomes available and does not claim to exhaust every Chinese or US desktop product.

## Architecture and source map

```mermaid
flowchart LR
  UI[React classroom / business UI] --> Preload[Isolated preload]
  Preload --> IPC[Trusted sender / action / payload checks]
  IPC --> Main[Electron main services]
  Main --> OS[Windows / menus / system capabilities]
  Main --> Data[Workspace / business data / logs]
  Main --> Jobs[Worker / Utility / fixed sidecar]
  Main --> Update[GitHub Releases update state]
  Main -->|Structured or directed events| Preload
  Preload --> UI
  Remote[Remote document view] --> Session[Separate session / permissions]
```

Renderer calls `window.electronLab.invoke(...)`, checks `LabResult` and subscribes through removable `onEvent` listeners. Main validates a registered window, top-level frame, trusted origin, action and payload. Preload does not expose Node, raw IPC events or arbitrary executable/path access.

The production UI loads from `lab://app`. Remote views have no privileged application preload. Utility/sidecar isolation supplies lifecycle and failure boundaries; it does not automatically make arbitrary third-party code safe.

| Entry                                                                                                                                           | Responsibility                                                                                      |
| ----------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| [src/App.tsx](src/App.tsx)                                                                                                                      | Shell, fifteen-page navigation, command palette and independent windows.                            |
| [curriculum.ts](src/data/curriculum.ts) / [hybrid.ts](src/data/hybrid.ts)                                                                       | Lessons, integration routes, references and teaching paths.                                         |
| [business-catalog.ts](shared/business-catalog.ts) / [business-labs.ts](shared/business-labs.ts) / [seeds](shared/business-seeds.ts)             | Catalog, lab metadata and shared quotation sample.                                                  |
| [Business.tsx](src/pages/Business.tsx) / [BusinessLab.tsx](src/pages/BusinessLab.tsx) / [src/business](src/business)                            | Three tables, matrix/exports and practical renderer engines/UI.                                     |
| [Products.tsx](src/pages/Products.tsx)                                                                                                          | Product/company views, filters, technical evidence, four-product comparison and exports.            |
| [Desktop schema](shared/desktop-products/schema.ts) / [China data](shared/desktop-products/china.ts) / [US data](shared/desktop-products/us.ts) | Typed companies, product records, technical claims and dated sources.                               |
| [Desktop index](shared/desktop-products/index.ts) / [document generator](scripts/update-desktop-products-docs.ts)                               | Catalog queries, evidence levels, CSV/JSON, explicit research hosts and the complete static tables. |
| [contracts.ts](shared/contracts.ts) / [business contracts](shared/business-contracts.ts)                                                        | Serializable bridge/results/events, allowlist and DTOs.                                             |
| [preload.ts](electron/preload.ts) / [main.ts](electron/main.ts)                                                                                 | Isolated bridge, startup/windows/protocol and dispatch/security.                                    |
| [core.ts](electron/core.ts) / [native.ts](electron/native.ts)                                                                                   | Workspace/files/menus, system/media/diagnostic operations.                                          |
| [store.ts](electron/store.ts) / [business-store.ts](electron/business-store.ts)                                                                 | Snapshots, serialized atomic transactions and recovery.                                             |
| [business.ts](electron/business.ts) / [business-policy.ts](electron/business-policy.ts)                                                         | Calendar/chat, fixed diagnostics and approved workflow.                                             |
| [hybrid-runtime.ts](electron/hybrid-runtime.ts) / [hybrid-compute.ts](electron/hybrid-compute.ts)                                               | Fixed jobs, SQLite/native/WASM and optional runtime services.                                       |
| [native/compute](native/compute) / [resources/hybrid](resources/hybrid)                                                                         | C++/WAT, fixed workers/scripts and target resources.                                                |
| [updater.ts](electron/updater.ts)                                                                                                               | Real/simulated state and platform installation policy.                                              |
| [scripts](scripts) / [tests](tests)                                                                                                             | Build/release/acceptance and policy/storage/engine/Electron regressions.                            |
| [.github/workflows](.github/workflows)                                                                                                          | Platform CI, installer builds, provenance verification and drafts.                                  |

[Architecture](docs/ARCHITECTURE.md) explains full operation chains, ownership, state synchronization, grants and cleanup. Lesson code is a teaching excerpt; the full executable implementation is the reference for copying or changing behavior.

## Development commands

Run from the repository root. Prepare native resources before tests that load them. The `pack`/`dist` scripts perform preparation themselves.

| Command                                                                            | Purpose                                                                                                    |
| ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `npm ci`                                                                           | Install locked dependencies.                                                                               |
| `npm run electron:install`                                                         | Download/verify Electron runtime.                                                                          |
| `npm run dev` / `npm run dev:web`                                                  | Electron development / loopback browser preview.                                                           |
| `npm run build:wasm` / `npm run build:native`                                      | Compile WAT / current platform C++ addon.                                                                  |
| `npm run hybrid:prepare`                                                           | Prepare both compute resources.                                                                            |
| `npm run typecheck`                                                                | Strict TypeScript check.                                                                                   |
| `npm test`                                                                         | Node policy, storage, engine, target and release tests.                                                    |
| `npm run check`                                                                    | Typecheck followed by Node tests.                                                                          |
| `npm run build`                                                                    | Release policy, main/preload/renderer and artifact checks.                                                 |
| `npm run preview` / `npm start`                                                    | Run built application; build first.                                                                        |
| `npm run format` / `npm run format:check`                                          | Apply/check Prettier style.                                                                                |
| `npm run docs:products`                                                            | Regenerate the complete company/product/source tables in docs/DESKTOP_PRODUCTS.md from typed catalog data. |
| `npm run test:e2e`                                                                 | Production Electron regression and business UI tests.                                                      |
| `npm run test:hybrid`                                                              | Electron tests matching hybrid integration.                                                                |
| `npm run test:ui`                                                                  | Workspace UI acceptance script.                                                                            |
| `npm run test:package`                                                             | macOS arm64 ASAR/Fuses/data acceptance; package first.                                                     |
| `npm run test:upgrade -- --help`                                                   | Two downloaded public-release macOS app verifier usage.                                                    |
| `npm run icons`                                                                    | Generate app/tray icons.                                                                                   |
| `npm run pack`                                                                     | Current-host application directory.                                                                        |
| `npm run dist`                                                                     | Current-host default installers without publication.                                                       |
| `npm run dist:mac` / `npm run dist:win` / `npm run dist:linux`                     | Compatible-host DMG/ZIP, NSIS or AppImage/DEB.                                                             |
| `npm run dist:release -- mac arm64`                                                | Release assets for a matching target; supported alternatives include win x64/linux x64.                    |
| `npm run release:prepare`                                                          | Generate/validate version and release policy.                                                              |
| `npm run release:verify -- --platform mac --arch arm64 --stage release-stage`      | Verify one target into new staging directory.                                                              |
| `npm run release:collect -- --directory release-artifacts --output release-assets` | Validate/combine all five targets.                                                                         |
| `npm run update:server`                                                            | Loopback teaching feed on 127.0.0.1:8848.                                                                  |

See [Operations](docs/OPERATIONS.md) and [GitHub Releases](docs/GITHUB_RELEASES.md) for detailed setup, contracts and commands.

## Testing and verification

After dependencies and native preparation:

```sh
npm run check
npm run format:check
npm run build
npm run test:e2e
```

For business-only Electron workflows:

```sh
npm run test:e2e -- --grep business
```

Node tests cover policies, formulas, real files/concurrency, ICS/messages/approval, native targets and release/update integrity. Electron tests launch the production application with actual windows, IPC, crashes, media, persistence and UI actions. The package verifier runs the ASAR app outside the project working directory.

The current company catalog source passed **122 Node tests and 27 real Electron tests**, including data integrity, evidence, filtering, comparison, native CSV / JSON export and navigation to business scenarios. For the released **v1.1.0 baseline**, local checks passed 114 Node tests, 26 real Electron tests and UI acceptance with zero page errors. Business package acceptance also checks real navigation/matrix boundaries, quotation/editor/bookmarks across restart, diagnostics, approval/single execution and existing hybrid/Fuses/update behavior. [Verification](docs/VERIFICATION.md) records the dates and distinguishes source, CI, installer and upgrade evidence; local success is not a claim of every target's first-install or device validation.

Tests use temporary profiles and clean up owned processes/data. Dialog answers are replaced for automation; IPC, writes, image decoding, playback and windows remain real. Package/upgrade tests temporarily enable loopback Chromium debugging only for their own launches. Notification presentation, calendar import, hardware, OS trust and actual automatic installation need corresponding environment checks.

## Packaging, releases and updates

### Local packages

```sh
npm run pack
npm run dist
```

Artifacts are in `release/`; a macOS arm64 directory app is `release/mac-arm64/Electron Lab.app`. These commands use `publish: never` and do not create tags/upload/publication.

Build on the target OS. Before packaging, the native target verifier checks platform, architecture, Electron version and source/binary digests. Default scripts prepare the host target; cross-system packaging is rejected. Same-system alternate architecture requires its own addon first, then a matching builder architecture; see [Hybrid distribution](docs/HYBRID_TECHNOLOGIES.md).

ASAR code, documentation and fixed hybrid resources are packaged. Python/FFmpeg/models remain user-provided. Fuses disable RunAsNode, Node options and main inspector arguments, and require loading app code from ASAR.

### GitHub delivery

```mermaid
flowchart LR
  Main[Reviewed main] --> Tag[Matching stable tag]
  Tag --> Build[Five hosted targets]
  Build --> Hashes[Validate hashes / metadata / asset set]
  Hashes --> Sign[GitHub OIDC / Sigstore]
  Sign --> Verify[Verify every signed asset]
  Verify --> Draft[Release draft]
  Draft --> Publish[Review and publish]
  Publish --> Client[Public stable client checks]
```

CI checks macOS/Windows/Linux and real Electron. The release workflow builds macOS arm64/x64, Windows x64 and Linux x64/arm64 on matching hosted runners, validates installers/blockmaps/metadata and creates a draft only after provenance checks. PRs receive read-only preview artifacts, with no publication/signing secrets.

A stable `vX.Y.Z` tag must match the package and lockfile root versions, and its commit must already be in main. Existing public assets are preserved. Maintainers review complete assets, provenance and actual installation/upgrade behavior before publishing. [GitHub Releases](docs/GITHUB_RELEASES.md) documents the full process and optional signing configuration.

### Signing and verification

| Mechanism               | What it verifies                                                          | Default scheme                                                                              |
| ----------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Checksums/update SHA512 | File bytes match a recorded digest.                                       | Generated metadata and SHA256SUMS.txt.                                                      |
| GitHub OIDC/Sigstore    | Signed digest is bound to repository, hosted workflow, source ref/commit. | Keyless provenance.sigstore.json; no additional signing-service account.                    |
| OS signing/notarization | Platform publisher identity and required notarization.                    | macOS ad hoc; Windows has no Authenticode identity. Developer ID/notarization are optional. |

Provenance does not replace platform certificates or guarantee warning-free installation. SignPath Foundation is a researched free Windows option requiring eligibility/account/approval; it is not already configured. See [Free signing](docs/FREE_SIGNING.md) and [Signing](docs/SIGNING.md).

After the target release is public, install GitHub CLI and verify its complete downloaded assets in a new directory:

```sh
gh release download v1.2.0 --repo morinyan/electron-lab --dir release-assets
node scripts/verify-release-assets.mjs --directory release-assets --repo morinyan/electron-lab --attestation
```

This verifies every target, actual bytes and metadata and calls official attestation verification with recorded source identity. Topic guides explain single-file and manual-workflow verification.

### Upgrade an installed client

Public `morinyan/electron-lab` Releases are the default provider; no GitHub client login or embedded GH_TOKEN/GITHUB_TOKEN/PAT is needed. Only public stable versions with required assets qualify.

When upgrading from v1.1.0 or an earlier version to **v1.2.0**, verify the discovered target, repository and architecture, then open “企业产品库” after restarting to view the new page.

1. Choose “检查真实更新” under “发布与更新”; inspect installed/discovered versions, repository and architecture.
2. Default **macOS**: choose “到 Release 下载更新”, verify matching DMG/ZIP, fully quit and replace the existing app.
3. **Windows NSIS / writable Linux AppImage**: approve download, wait for verification, then separately approve “安装并重启”.
4. **DEB**: use the package manager for the new package.
5. Reopen and check version, notes/tasks/settings/learning progress and saved business data. Export a backup before an upgrade exercise.

Startup checking is **off by default**. Check, download and installation are separate states; checking does not silently restart. Development/simulation never install. Default ad hoc macOS stays manual; Developer ID/notarized automatic installation needs an explicitly configured signed release and valid baseline.

An optional valid `updateFeed` selects generic updates; clearing it restores GitHub. `update:server` is a loopback feed for local teaching assets, not public hosting. [Upgrade testing](docs/UPGRADE_TEST.md) explains two-version macOS validation and platform acceptance.

Fork maintainers should change repository/homepage/bugs, relevant links and build configuration, then rebuild so release policy and updater use their repository. Keep publication credentials out of clients/forks.

The verified public macOS arm64 applications passed a real **v1.1.0 → v1.2.0** exercise: the old application discovered the GitHub release, and the new application retained notes, tasks, settings, progress, favorites and the dark theme. The downloaded v1.2.0 ASAR app also passed company product library, business/hybrid execution and restart checks. Historical v1.0.1 → v1.1.0 success and two v1.0.2 network timeouts remain recorded. See [Verification](docs/VERIFICATION.md) for dated evidence and the limits of OS installation validation.

## Configuration, data and privacy

| Preference           | Default                  | Behavior                                                         |
| -------------------- | ------------------------ | ---------------------------------------------------------------- |
| Theme                | system                   | Follow OS/light/dark.                                            |
| Close to tray        | false                    | Supported-platform residency/tray behavior.                      |
| Notifications        | true                     | App request enabled; OS permissions/Do Not Disturb still apply.  |
| Startup update check | false                    | Opt in to contacting the source at startup.                      |
| Launch at login      | false                    | Installed/platform-specific native preference with confirmation. |
| Shortcut             | CommandOrControl+Shift+L | Register and report conflicts.                                   |
| Custom update feed   | Empty                    | Public GitHub; valid nonempty feed uses generic.                 |
| Editor font size     | 15                       | Local editor appearance.                                         |

| Development variable/resource         | Purpose                                                                    |
| ------------------------------------- | -------------------------------------------------------------------------- |
| `ELECTRON_LAB_DATA_DIR`               | Development profile override; packaged app uses OS userData.               |
| `ELECTRON_LAB_UPDATE_PORT`            | Teaching server port, default 8848.                                        |
| `ELECTRON_MIRROR`                     | Optional trusted runtime mirror with existing verification.                |
| `ELECTRON_LAB_NODE_HEADERS`           | Optional build-only installed Node headers; default uses Electron headers. |
| electron-builder.yml / release policy | App identity, targets/resources, repository/signing mode.                  |

No cloud key is needed for the classroom. Ollama uses fixed `http://127.0.0.1:11434`; arbitrary endpoints/tools are not renderer capabilities. Signing credentials belong in CI secrets, never frontend `VITE_*` variables.

To isolate development on macOS/Linux:

```sh
ELECTRON_LAB_DATA_DIR="$PWD/.runtime/sandbox" npm run dev
```

On Windows PowerShell:

```powershell
$env:ELECTRON_LAB_DATA_DIR = "$PWD\.runtime\sandbox"
npm run dev
```

### Local persistence

Development defaults to ignored `.runtime/`; packaged app uses system `userData`. Inspect its actual path in settings/app information rather than assuming an installation directory.

| Data                                               | Profile location        | Behavior                                                         |
| -------------------------------------------------- | ----------------------- | ---------------------------------------------------------------- |
| Notes/tasks/settings/completion/favorites          | workspace.json          | Validated atomic transactions; notes merge by ID.                |
| Spreadsheet/editor/history/bookmarks/calendar/chat | business.json, schema 1 | Separate atomic revisions, bounded history and durable receipts. |
| SQLite index and hybrid outputs                    | hybrid/                 | Index over saved notes and controlled experiment files.          |
| Structured rotating logs                           | logs/                   | Local diagnostics.                                               |
| Crash records/dumps                                | crashes/                | Local, automatic upload disabled.                                |
| Canvas/playlist/game                               | Renderer/page memory    | Export outputs before leaving when you need retention.           |

Original workspace format and app identity remain compatible. Spreadsheet/editor saves reject stale revisions; corruption recovery preserves the original file. Same-note simultaneous editing uses existing last-write-wins UI behavior; cross-device/real-time collaborative merging is further work. Workspace JSON is not an encrypted vault; safeStorage experiments depend on the real system backend.

### Network and privacy

Notes/tasks/messages/chosen images/media stay local. External contacts occur when opening official references/document views, running networking/update experiments or enabling startup checks. Ollama access needs an explicit detection/generation action; no model download occurs.

Camera/microphone/recording require user action and OS authorization. Logs/dumps/screenshots/traces/diagnostic exports can contain personal data; review before sharing. Production uses isolation/sandbox/CSP, trusted sender checks, bounded payloads and window-bound file grants. Report exploitable problems privately through [SECURITY.md](SECURITY.md).

## Documentation index

Use [docs/README.md](docs/README.md) for the complete document navigation. Detailed guides are mainly Chinese, sharing source IDs and paths.

| Document                                                                                                                                                                                         | Purpose                                                                                           |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| [Chinese README](README.md)                                                                                                                                                                      | Complete project home in Simplified Chinese.                                                      |
| [Capabilities](docs/CAPABILITIES.md)                                                                                                                                                             | 70 lessons and actual API scope.                                                                  |
| [Business scenarios](docs/BUSINESS_SCENARIOS.md)                                                                                                                                                 | Complete three tables, sources, ten teaching workflows and acceptance goals.                      |
| [Company desktop products](docs/DESKTOP_PRODUCTS.md)                                                                                                                                             | Complete Chinese/US company and product tables, technical evidence, methodology and source index. |
| [Business backend](docs/business/BACKEND_LABS.md) / [package acceptance](docs/business/PACKAGE_ACCEPTANCE.md)                                                                                    | DTO/storage/ICS/chat/diagnostics/approval and actual ASAR acceptance.                             |
| [Hybrid technologies](docs/HYBRID_TECHNOLOGIES.md)                                                                                                                                               | Fifteen routes/seven experiment groups.                                                           |
| [Helpers](docs/hybrid/MULTILINGUAL_HELPERS.md) / [data/media](docs/hybrid/DATA_AND_MEDIA.md) / [AI/GPU](docs/hybrid/AI_AND_GPU.md) / [devices/sync/plugins](docs/hybrid/DEVICES_SYNC_PLUGINS.md) | Focused integration instruction.                                                                  |
| [Architecture](docs/ARCHITECTURE.md) / [operations](docs/OPERATIONS.md) / [advanced](docs/ADVANCED.md)                                                                                           | Processes, lifecycles, local work and additional integrations.                                    |
| [Release](docs/RELEASE.md) / [GitHub Releases](docs/GITHUB_RELEASES.md)                                                                                                                          | Local/cloud build, staging, provenance, drafts and failure recovery.                              |
| [Signing](docs/SIGNING.md) / [free signing](docs/FREE_SIGNING.md)                                                                                                                                | OS trust, installation conditions, Sigstore and researched SignPath.                              |
| [Upgrade](docs/UPGRADE_TEST.md) / [verification](docs/VERIFICATION.md)                                                                                                                           | Public downloads, replacement tests and dated actual evidence.                                    |
| [Changelog](CHANGELOG.md)                                                                                                                                                                        | Versioned changes.                                                                                |
| [Contributing](CONTRIBUTING.md) / [security](SECURITY.md) / [conduct](CODE_OF_CONDUCT.md) / [license](LICENSE)                                                                                   | Project policies.                                                                                 |

## Troubleshooting

| Symptom/question                     | Check                                                                                                                       |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| Company product library missing      | Upgrade to v1.2.0 and open “企业产品库”; the complete research tables are also available in the repository.                 |
| Runtime missing/download failed      | Run electron:install; inspect network/checksum error. Use trusted mirrors while preserving verification.                    |
| Native module unavailable            | Run hybrid:prepare with compiler tools; verify target/digests. macOS arm64 addon cannot be reused on Windows/x64.           |
| Resource missing in a package        | Check beforePack/target preparation and resources/hybrid; run the actual target app.                                        |
| Python/FFmpeg/Ollama unavailable     | Read runtime panel. Prepare supported local tool/service; FFmpeg needs ffprobe and Ollama an installed local model.         |
| Native buttons fail in browser       | Start npm run dev; browser preview is not Electron.                                                                         |
| Port 5173 occupied                   | Stop the relevant development server or consistently adjust its configuration; the project uses a strict port.              |
| Notification/media absent            | Check explicit authorization, OS privacy/Do Not Disturb and installed identity; scheduling success is not display evidence. |
| Webpage/bookmark rejected            | Only explicit teaching HTTPS hosts are accepted; remote views have no local privileges.                                     |
| Chat empty                           | Join Alice/Bob in separate app windows; unjoined windows have no message-body view.                                         |
| Calendar reminder lost               | Current-run/window ownership; editing/deleting/closing cancels it. Re-enable after editing.                                 |
| Save conflicts                       | Retain draft, reload current revision and reapply or merge; do not bypass checks.                                           |
| Updates manual/unsupported/simulated | Check installation mode and actual NSIS/AppImage versus default macOS or development.                                       |
| Version not found                    | Check public stable release, repository/version/architecture and complete metadata; drafts/prereleases are excluded.        |
| Agent model?                         | Business Agent is fixed/reviewed; Ollama is separate. Model-driven tools need validated integration.                        |
| Production reuse?                    | Adapt the domain model, actual backend/engine, permissions, recovery, release process and meaningful tests.                 |

Report app/source version, OS/architecture, installation method, reproduction, expected/actual result and a minimal redacted log. [Issue templates](.github/ISSUE_TEMPLATE) and [Operations](docs/OPERATIONS.md) help make a report actionable.

## Contributing, support and license

Implementation fixes, lessons, business research, integrations, platform checks, accessibility and translations are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md). Open a focused [issue](https://github.com/morinyan/electron-lab/issues) for substantial design/dependency work or reproducible bugs; report vulnerabilities privately.

Connect a concrete task/defect to behavior, code and validation. Update both README languages and affected catalogs/guides. New actions need sender/input checks and cleanup; preserve data compatibility and accurately label implementation, condition, simulation and reference scope. List platforms actually tested.

This is a maintained open-source learning project with community issues/PRs, rather than a promised service SLA or certification. The [repository](https://github.com/morinyan/electron-lab), [releases](https://github.com/morinyan/electron-lab/releases) and [verification record](docs/VERIFICATION.md) provide maintenance evidence.

Licensed under [MIT](LICENSE). Dependencies and third-party resources retain their licenses and attribution. Check runtime/codec/model/asset redistribution before bundling them. `private: true` in package.json prevents accidental npm publication; it does not restrict the MIT license or GitHub source/distribution.
