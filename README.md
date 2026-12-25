# Herdr Finder

Find the agent that needs you without visiting every workspace. Search across open spaces and Git worktrees, preview the selected terminal or Git status, then press Enter to jump in.

![Herdr Finder demo: filter workspaces by typing map, preview the next agent, toggle Git status, and use ! to find agents waiting for input](demo.gif)

[View the animation](demo.gif) · [Static screenshot](preview.png) · Recorded in Herdr App with fictional workspaces.

## Install

For **Herdr App**, not Herdr TUI. Tested on macOS with Herdr App 0.1.21. Requires Git with `worktree list --porcelain -z` support and Herdr Core. No Node runtime is needed to use the mod.

1. Clone `https://github.com/veetase/herdr-finder-mod.git`. Review [what the mod runs](#access-and-removal) before installing.
2. Copy `mods/herdr-finder` and `mods/herdr-remove` into `${HERDR_APP_HOME:-~/.config/herdr-app}/mods/`. Copy `herdr-prefix` and `herdr-dots` too if you want the optional features below. Stop if a destination already exists; back up or reconcile it first. Only the `.js` files and `mod.json` are required.
3. Merge the `mod:herdr-finder` section of [keys.json](keys.json) into your app's `keys.json`. For prefix shortcuts, merge the other sections too. Don't replace your whole file. Resolve conflicts first: the example claims Ctrl+B, which you may already use for tmux.
4. Open **Find workspace or worktree** in the command palette, or run `herdr-app do mod.open --name herdr-finder`.

## Navigate

Type fuzzy terms separated by spaces to match a name, branch, path, machine or agent title. Try `!` for agents waiting on you, `@done` for unread results, `@working`, `@idle`, `@none`, or `@pi search` to narrow by agent and text.

| Key | Action |
| --- | --- |
| ↑ / ↓ or Ctrl+K / Ctrl+J | Preview another row without switching |
| Tab | Toggle terminal and Git status |
| Enter | Focus the matched agent, switch spaces or open a checkout |
| Esc / Ctrl+C | Dismiss |
| Ctrl+R / Ctrl+X | Rename / close a space without deleting its worktree |
| Ctrl+T | Create a worktree in the selected repository |
| Ctrl+D | Review worktree removal |
| Ctrl+Shift+D | Review force removal directly |

**Optional prefix:** Ctrl+B then W opens the finder. Lowercase J moves down and K moves up in space order, wrapping at either end. Repeat within 500 ms. Press `?` in the prefix popup for all bindings. Edit `mod:herdr-prefix` in `keys.json` to remap actions. The optional `herdr-prefix.review` action needs a separately installed `herdr-review-mod` and is not bound by default.

**Optional dots:** In a personal layout, insert this block before the work area in a horizontal row. It shows one clickable dot per open space. The current one is larger. No layout changes are required for the finder.

```json
{ "id": "workspace-dots", "type": "block", "content": { "mod": "herdr-dots" }, "size": { "px": 26 }, "resizable": false }
```

## Access and removal

The finder reads workspace metadata, runs Git in workspace folders (including connected machines), and calls `hc read` for the selected terminal. Previews may show sensitive output. The mod does not save previews or send them to a third-party service. It highlights language-tagged code fences, not the original terminal colors. The prefix can forward keys to a terminal.

**Removal deletes files, including ignored files.** It can stop the selected workspace's terminals even if deletion then fails. The branch stays. For a locked, dirty or rejected checkout, choose **Force remove…** or press F, then confirm with the button or Shift+Enter. This bypasses Git locks and can destroy local changes and unpushed submodule work. Verify the path and check other tools before confirming. Escape cancels. The finder stays open for further cleanup.

To uninstall, remove your bindings and any dots block before removing the mod directories you installed.

## Development

```sh
node --test *.test.mjs  # Node 22.18+; includes a disposable Git repository
for mod in "$PWD"/mods/*; do herdr-app check "$mod" || exit 1; done
```

See [RECIPE.md](RECIPE.md) for behavior and manual checks. Licensed under [Apache-2.0](LICENSE). The prefix adapts Herdr's [tmux-prefix example](https://github.com/herdrdev/herdr-layout-examples/tree/main/tmux-prefix).
