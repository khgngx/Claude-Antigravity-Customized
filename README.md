<a id="readme-top"></a>

[![Forks][forks-shield]][forks-url]
[![Stargazers][stars-shield]][stars-url]
[![Issues][issues-shield]][issues-url]

<br />
<div align="center">
  <h3 align="center">Claude &amp; Antigravity Customized</h3>

  <p align="center">
    A portable copy of my Claude (Claude Code + desktop) and Antigravity (CLI + IDE) settings. Clone it on a new Mac, run one script, and get the same look, permissions, hooks, and notifications.
    <br />
    <a href="https://github.com/khgngx/Claude-Antigravity-Customized"><strong>Explore the docs »</strong></a>
    <br />
    <br />
    <a href="https://github.com/khgngx/Claude-Antigravity-Customized/issues/new?labels=bug">Report Bug</a>
    &middot;
    <a href="https://github.com/khgngx/Claude-Antigravity-Customized/issues/new?labels=enhancement">Request Feature</a>
  </p>
</div>

<details>
  <summary>Table of Contents</summary>
  <ol>
    <li>
      <a href="#about-the-project">About The Project</a>
      <ul>
        <li><a href="#built-with">Built With</a></li>
        <li><a href="#project-structure">Project Structure</a></li>
      </ul>
    </li>
    <li>
      <a href="#getting-started">Getting Started</a>
      <ul>
        <li><a href="#prerequisites">Prerequisites</a></li>
        <li><a href="#installation">Installation</a></li>
      </ul>
    </li>
    <li><a href="#usage">Usage</a></li>
    <li><a href="#roadmap">Roadmap</a></li>
    <li><a href="#contributing">Contributing</a></li>
    <li><a href="#license">License</a></li>
    <li><a href="#contact">Contact</a></li>
    <li><a href="#collaborators">Collaborators</a></li>
    <li><a href="#acknowledgments">Acknowledgments</a></li>
  </ol>
</details>

## About The Project

Everything I configured by hand for **Claude** and **Antigravity** lives in two separate folders, each with its own installer. JSON settings are **merged** into what is already on the machine (never overwritten), every replaced file is backed up first, and re-running the installer is safe.

### Key Features

| Area | What you get |
|---|---|
| Claude Code | `auto` permission mode, `opus` model, `claude-orange` theme, orange status line with git branch and usage (refresh 3s), plugin toggles, three disabled skills, global `CLAUDE.md` |
| Claude desktop | Dark theme, built-in browser preference, three mods (`agy-look`, `sticky-header`, `session-label`) |
| Antigravity CLI | `tokyo night` color scheme, `TURBO` permission preset, status line matching Claude's, `swarm` plugin on |
| Antigravity IDE | The nine extensions I use (Python, Go, Docker, clangd, Ruby LSP, pyrefly...) |
| Notifications | One finish banner shared by both agents: native macOS notification, terminal flash, VS Code terminal-focus extension |
| MCP (optional) | StitchMCP template. It is the only part that needs an API key, which is never stored in the repo. Skip it and everything else still installs |

<p align="right"><a href="#readme-top"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/assets/top-dark.svg"><img src=".github/assets/top-light.svg" width="26" height="26" alt="Back to top"></picture></a></p>

### Built With

* [![Bash][Bash-shield]][Bash-url]
* [![jq][jq-shield]][jq-url]
* [![Node.js][Node-shield]][Node-url]
* [![Swift][Swift-shield]][Swift-url]

<p align="right"><a href="#readme-top"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/assets/top-dark.svg"><img src=".github/assets/top-light.svg" width="26" height="26" alt="Back to top"></picture></a></p>

### Project Structure

```txt
claude/         Claude Code + desktop: settings, themes, status line, notifier app, desktop mods
  install.sh    Installs into ~/.claude, ~/.claude.json, ~/Library/Application Support/Claude
antigravity/    Antigravity CLI + IDE: settings, hooks, status line, MCP template, extension list
  install.sh    Installs into ~/.gemini and ~/.antigravity
lib/common.sh   Shared helpers: backup, atomic JSON merge
install.sh      Runs both installers
```

<p align="right"><a href="#readme-top"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/assets/top-dark.svg"><img src=".github/assets/top-light.svg" width="26" height="26" alt="Back to top"></picture></a></p>

## Getting Started

### Prerequisites

* macOS (the notifier is Swift/AppKit)
* `jq`, `rsync`, and `node` (status line usage segment)
* Xcode Command Line Tools for `swiftc` (`xcode-select --install`); without it the banner falls back to a sound

### Installation

1. Clone the repository
   ```sh
   git clone https://github.com/khgngx/Claude-Antigravity-Customized.git
   cd Claude-Antigravity-Customized
   ```
2. Preview the changes (nothing is modified)
   ```sh
   ./install.sh --dry-run
   ```
3. Install both sides, or just one. No API key or manual copying is needed.
   ```sh
   ./install.sh                  # Claude + Antigravity
   ./claude/install.sh           # Claude only
   ./antigravity/install.sh      # Antigravity only
   ```
   Optional: to also set up the StitchMCP server, pass your own key: `STITCH_API_KEY=... ./antigravity/install.sh`.
4. Restart Claude Code, Claude desktop, and `agy`.

<p align="right"><a href="#readme-top"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/assets/top-dark.svg"><img src=".github/assets/top-light.svg" width="26" height="26" alt="Back to top"></picture></a></p>

## Usage

### Installer options

| Script | Flag | Effect |
|---|---|---|
| `claude/install.sh` | `--no-notifier` | Skip the finish banner and VS Code extension |
| `claude/install.sh` | `--no-mods` | Skip the Claude desktop mods |
| `claude/install.sh` | `--no-desktop` | Skip Claude desktop preferences |
| `antigravity/install.sh` | `--no-notifier` | Do not install the shared banner if it is missing |
| `antigravity/install.sh` | `--no-ide` | Skip Antigravity IDE extensions |
| any | `--dry-run` | Print what would change |

### How existing files are handled

* JSON files are deep-merged with repo values winning; hook arrays and permission lists are unioned, so your own entries survive.
* Every changed file is copied to `~/.claude-agy-backup/<timestamp>/` first. To undo, copy it back.
* Claude desktop rewrites its own config while running, so its preferences are skipped (with a notice) until you quit the app and re-run.

### Deliberately not included

* **Credentials:** OAuth tokens, `~/.claude.json` as a whole (account, machine ID), the Stitch API key.
* **Per-machine data:** `remoteControlHostname`, migration flags, folder grants, approved origins, `git push` rules for specific repos, conversation history, caches.
* **Account-synced items:** `plugins/synced` and `skills/synced` return when you sign in with the same account; `expo` reinstalls from the marketplace declared in `settings.json`.
* **iTerm2 `cc-status`:** a machine-specific symlink. The hook is installed but silently skipped when the file is missing.

### Security notes

This setup favors automation. Think twice before applying it to a shared or work machine:

* Claude Code: `permissions.defaultMode = auto`
* Antigravity: `AGENT_PERMISSION_PRESET_TURBO`, `nonWorkspaceFileAccessPolicy = ALLOW`, `enableTerminalSandbox = false`

Edit `claude/settings.json` and `antigravity/config.userSettings.json` before installing if you want it stricter.

<p align="right"><a href="#readme-top"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/assets/top-dark.svg"><img src=".github/assets/top-light.svg" width="26" height="26" alt="Back to top"></picture></a></p>

## Roadmap

- [x] Split Claude and Antigravity into separate folders with their own installers
- [x] Idempotent JSON merge with timestamped backups
- [x] Installer tested end to end against a throwaway `HOME`
- [ ] Test on a clean Mac and compare the UI with the original machine
- [ ] Confirm the three Claude desktop mods are picked up on a new machine (they are copied by the original UUID; where the app registers them is unknown)
- [ ] Confirm Antigravity IDE extension install (the launcher on the original machine was a dangling symlink, so it could not be tried)
- [ ] Confirm `orchestratorModel: MODEL_PLACEHOLDER_M401` is accepted by newer `agy` builds; delete the line from `antigravity/config.userSettings.json` if not

See the [open issues](https://github.com/khgngx/Claude-Antigravity-Customized/issues) for a full list of proposed features and known issues.

<p align="right"><a href="#readme-top"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/assets/top-dark.svg"><img src=".github/assets/top-light.svg" width="26" height="26" alt="Back to top"></picture></a></p>

## Contributing

Contributions are welcome!

1. Fork the Project
2. Create your Feature Branch (`git checkout -b feature/AmazingFeature`)
3. Commit your Changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the Branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request


<p align="right"><a href="#readme-top"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/assets/top-dark.svg"><img src=".github/assets/top-light.svg" width="26" height="26" alt="Back to top"></picture></a></p>

## License

No explicit license file is currently included in this repository. Contact the author for usage permissions.

<p align="right"><a href="#readme-top"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/assets/top-dark.svg"><img src=".github/assets/top-light.svg" width="26" height="26" alt="Back to top"></picture></a></p>

## Contact

Nguyen Van Khang - [@khgngx](https://github.com/khgngx)

Project Link: [https://github.com/khgngx/Claude-Antigravity-Customized](https://github.com/khgngx/Claude-Antigravity-Customized)

<p align="right"><a href="#readme-top"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/assets/top-dark.svg"><img src=".github/assets/top-light.svg" width="26" height="26" alt="Back to top"></picture></a></p>

## Collaborators

<p>
  <a href="https://github.com/khgngx"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/assets/khgngx-dark.png"><img src=".github/assets/khgngx-light.png" width="140" alt="Khang (@khgngx)"></picture></a>&nbsp;&nbsp;&nbsp;<a href="https://antigravity.google/"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/assets/anti-dark.png"><img src=".github/assets/anti-light.png" width="140" alt="Anti (Antigravity)"></picture></a>&nbsp;&nbsp;&nbsp;<a href="https://claude.ai/"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/assets/claude-dark.png"><img src=".github/assets/claude-light.png" width="140" alt="Claude (Claude Code)"></picture></a>
</p>

<p align="right"><a href="#readme-top"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/assets/top-dark.svg"><img src=".github/assets/top-light.svg" width="26" height="26" alt="Back to top"></picture></a></p>

## Acknowledgments

* [Claude Code](https://claude.ai/code)
* [Antigravity](https://antigravity.google/)
* [Best-README-Template](https://github.com/othneildrew/Best-README-Template)

<p align="right"><a href="#readme-top"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/assets/top-dark.svg"><img src=".github/assets/top-light.svg" width="26" height="26" alt="Back to top"></picture></a></p>

[forks-shield]: https://img.shields.io/github/forks/khgngx/Claude-Antigravity-Customized.svg?style=for-the-badge
[forks-url]: https://github.com/khgngx/Claude-Antigravity-Customized/network/members
[stars-shield]: https://img.shields.io/github/stars/khgngx/Claude-Antigravity-Customized.svg?style=for-the-badge
[stars-url]: https://github.com/khgngx/Claude-Antigravity-Customized/stargazers
[issues-shield]: https://img.shields.io/github/issues/khgngx/Claude-Antigravity-Customized.svg?style=for-the-badge
[issues-url]: https://github.com/khgngx/Claude-Antigravity-Customized/issues
[Bash-shield]: https://img.shields.io/badge/Bash-4EAA25?style=for-the-badge&logo=gnubash&logoColor=white
[Bash-url]: https://www.gnu.org/software/bash/
[jq-shield]: https://img.shields.io/badge/jq-000000?style=for-the-badge&logo=jq&logoColor=white
[jq-url]: https://jqlang.github.io/jq/
[Node-shield]: https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white
[Node-url]: https://nodejs.org/
[Swift-shield]: https://img.shields.io/badge/Swift-F05138?style=for-the-badge&logo=swift&logoColor=white
[Swift-url]: https://www.swift.org/
