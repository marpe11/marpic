# Marpic

**Clipboard manager + screenshot tool** for Windows, macOS and Linux.

![License](https://img.shields.io/badge/license-MIT-blue)
![Platforms](https://img.shields.io/badge/platforms-Windows%20%7C%20macOS%20%7C%20Linux-lightgrey)
![Version](https://img.shields.io/badge/version-0.1.0-green)
![Electron](https://img.shields.io/badge/Electron-44-47848f?logo=electron&logoColor=white)
![React](https://img.shields.io/badge/React-18-61dafb?logo=react&logoColor=black)

**[Português](README.md)** | **English** | **[中文](README.zh-CN.md)**

---

Two apps in one: everything you copy is kept in a searchable history, and every screenshot you take automatically lands in that same history. Inspired by [Pasta](https://apps.apple.com/app/pasta-clipboard-manager/id1438389787) (clipboard) and [Lightshot](https://app.prntscr.com/) (screenshots), rebuilt as free and open source software.

![Marpic history](docs/screenshots/history.png)

## Why Marpic?

- **Press Print → saved → recoverable.** A copied screenshot instantly becomes a clipboard history item. No more hunting for lost files in folders.
- **Panel near the cursor.** `Ctrl+Alt+V` opens the history right where you're working; `Enter` pastes back into the previous app.
- **Full screenshot editor.** Selection with live dimensions, arrows, rectangles, marker, text, blur — Lightshot style.
- **Code Shot.** Frames your crop inside a macOS-style window over a gradient background (ray.so/carbon aesthetic) — perfect for sharing code.
- **Local-first and private.** Everything in SQLite on your machine. No account, no sync, no telemetry.

## Features

### 📋 Clipboard

- Automatic history of everything you copy: **text, URL, email, color, image, screenshot and file**
- **Grid with day separators** (Today/Yesterday/date) and a sidebar with filters by **source app**, **type**, **favorites** and your own **collections**
- **Search** by content, app, type and window title — with synonyms (`photo` finds images, `password` finds secrets)
- **Obfuscated passwords**: password managers are detected, content stays masked and is only revealed while holding `Alt`
- Preview with `Space`, context menu (copy, copy as plain text, paste, open, show in folder, delete) and **undo/redo for deletions**
- Tray icon with capture pause, history clearing and shortcuts shown next to each action

### 📸 Screenshot

- Fullscreen overlay **per monitor** with animated fade and the selected area at full brightness
- Selection with a **live dimensions badge** (`560×360`), move/resize across 8 zones, double-click = full screen, arrow keys nudge 1px, `Shift+arrows` resizes
- Tools: **pencil, line, arrow, ellipse, rectangle, marker, text, blur and color picker** (thickness via scroll or `Ctrl +/-`)
- Actions: **Save** PNG, **Copy** (goes to the clipboard *and* the history), **Print** and **Code Shot**

![Screenshot editor](docs/screenshots/overlay.png)

### 🪟 Window Shot

`Alt+PrintScreen` opens a picker with **live thumbnails of open windows** — pick one and it's captured at full resolution, already pre-selected in the editor.

![Window Shot](docs/screenshots/winshot.png)

### ⚙️ Preferences

**Launch at login** (Login Items on macOS, Run registry key on Windows), reconfigurable shortcuts with a recorder (click and press the new combination), history limit by count, and more to come.

![Preferences](docs/screenshots/settings.png)

## Shortcuts

| Shortcut (Windows/Linux) | Shortcut (macOS) | Action |
|---|---|---|
| `Ctrl+Alt+V` | `⌘⌥V` | Show/hide the history panel |
| `PrintScreen` | `⌘⇧9` | Take a screenshot (selection overlay) |
| `Alt+PrintScreen` | `⌘⇧8` | Capture a window (Window Shot) |
| `Ctrl+1–9` | `⌘1–9` | Copy the item at that position (in the panel) |
| `Ctrl+F` | `⌘F` | Search |
| `Ctrl+L` | `⌘L` | Favorite item |
| `Ctrl+Backspace` | `⌘⌫` | Delete item |
| `Space` | `Space` | Preview item |
| `Enter` | `Enter` | Default action (copy/paste) |
| `Esc` | `Esc` | Close panel / cancel capture |

All global shortcuts can be remapped in Preferences.

## Installation

Download the installer from the [**Releases**](https://github.com/marpe11/marpic/releases) page:

| Platform | File |
|---|---|
| Windows | `Marpic Setup x.y.z.exe` (x64 and arm64) |
| macOS | `.dmg` |
| Linux | `.AppImage` / `.deb` |

Or build it yourself from source:

```bash
npm install
npm run dist   # outputs the installer to dist/
```

## Development

```bash
npm install        # install dependencies (+ better-sqlite3 rebuild)
npm run dev        # electron-vite dev with hot reload
npm run typecheck  # type checking (node + web)
npm run build      # production build to out/
npm run dist       # package with electron-builder to dist/
```

### Stack

| Layer | Choice |
|---|---|
| Framework | Electron + electron-vite + TypeScript |
| UI | React 18, custom CSS (dark, Pasta-style) |
| Persistence | better-sqlite3 (WAL) + on-disk blobs |
| Screen capture | `desktopCapturer` (native on all 3 platforms) |
| Packaging | electron-builder (NSIS / dmg / AppImage) |

### Project layout

```
marpic/
├── docs/                  # specification (SPEC.md) + reverse engineering
├── src/
│   ├── main/              # main process (Node)
│   │   ├── clipboard/     # watcher, classifier, filters
│   │   ├── storage/       # SQLite, blobs, migrations
│   │   ├── screenshot/    # capture, per-display overlays, window shot
│   │   ├── windows/       # main window, overlays, settings
│   │   ├── tray.ts        # tray icon
│   │   └── shortcuts.ts   # global shortcuts
│   ├── preload/           # IPC bridge (window.marpic)
│   └── renderer/
│       ├── history/       # history panel (React)
│       ├── overlay/       # screenshot editor (React)
│       ├── winshot/       # window picker (React)
│       └── settings/      # preferences (React)
└── scripts/               # e2e probes and screenshot generators
```

The screenshots in this README are generated reproducibly (without touching the real screen) with:

```bash
npx electron scripts/readme-shots-history.js
npx electron scripts/readme-shots-overlay.js
```

## Roadmap (phase 2)

- Upload to a self-hosted image service + URL sharing
- Reverse image search on Google
- Optional sync between machines

## License

[MIT](LICENSE)
