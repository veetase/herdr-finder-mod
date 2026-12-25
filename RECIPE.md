# Herdr Finder

A two-column fuzzy picker for workspaces, agents and linked Git checkouts. Move through results to see the selected agent's latest screen or the checkout's Git status without switching away from your work. Optional shortcuts and a narrow strip of status dots let you move between open spaces without opening the picker.

![Herdr Finder](preview.png)

## What you see

A centered modal occupies 94% of the window width and 88% of its height. Use the theme's popover surface, 16 px padding and a 16 px column gap. The left column takes 38% of the width. Its 40 px search box shows a chevron and result count. Scroll through 44 px rows with a dot, 14 px semibold name, 12 px muted branch or path and state, and an agent name or Here on the right. Hover highlights a row; the selection has a persistent background.

The right header shows the program or Git and the workspace name in the accent color with the path below. The inset, scrollable preview uses 13 px monospace text. Highlight fenced code, warnings, errors, successful checks and commands. Keep navigation hints at bottom left and contextual actions at bottom right.

## How it behaves

Sort by match quality, then by urgency: blocked (red #f7768e), done (blue #7aa2f7), working (amber #e0af68), idle (green #67c994), no agent (gray #8992a8). Use a hollow dot for unopened checkouts. Search across space name, branch, path, machine and agent title; each word must match. Support ! for blocked, @status and @program filters. Pick the most urgent matching agent, then the most recently changed.

Click to highlight, or wrap with arrows and Ctrl+J/K. Tab toggles Git and screen; default to Git without an agent. Enter opens the highlighted target. Escape or Ctrl+C dismisses. Ctrl+R renames a space, Ctrl+X closes it, Ctrl+T creates a checkout. Keep the picker and query after close, rename or removal.

Ctrl+D reviews removal. Show the path and warn about ignored files, locks and local changes. Offer Force remove… or F on blocked or rejected removals. Ctrl+Shift+D opens force review directly. Confirm normal removal with Enter and force only by a distinct click or Shift+Enter. Escape cancels. Keep the branch.

Optional left strip: stack 8 px clickable dots in 24 px cells, centered in a 26 px column, with the current dot 13 px. Ctrl+B then j/k moves down/up in that order with wrap and 500 ms repeat. Ctrl+B then w opens the picker; ? expands the shortcut list.

## Built from

Use native JavaScript GPUI views and Herdr App's theme, InputState, ScrollHandle and readonly EditorState. No custom art or layout is required. Merge keys.json sections, never replace unrelated bindings. The palette opens herdr-finder. Its helpers model.js and preview.js handle matching and screen formatting. Combine spaces(), panes() and agents() with exec of git worktree list --porcelain -z per repository. Deduplicate by machine and directory. Run hc read for the selected terminal or git status --short --branch on the correct machine. Use agent.focus, space.select, space.new, space.rename and space.close. Open the shipped worktree dialog for creation.

Open herdr-remove over the picker with folder, machine, optional space ID and force flag. Check checkout membership, other spaces, lock reason and Git status. Stop the selected space, wait for its terminals, recheck, then run git worktree remove from the primary checkout. Only explicit force uses two --force flags. Notify the finder on success to drop the cached row.

Optional herdr-prefix uses keys() and nextCommand() for the popup and repeat timer, runs tab, pane and space commands, and uses hc keys for forwarding. Optional herdr-dots is a block before the work area in a personal layout's root row; both use spaces() order.

## Watch out

Do not use a live terminal attachment for previews. Screen reads are plain text. Suppress only recognized Pi input and status footers. Limit previews to 400 lines, refresh the selected terminal about every 1.2 seconds and Git every 10 seconds, and discard late responses. Discovery starts from open spaces, not a machine-wide scan. Preserve the user's prefix if Ctrl+B is taken. A failed removal can leave a space closed. Other apps may use a checkout without appearing in Herdr.

## Done when

Check each mod with herdr-app check. Search a partial branch name and a blocked agent; moving the cursor must not change the active space. Toggle Git, cancel, then reopen and jump to a result. Test force and cancellation only on disposable linked checkouts. Confirm that the main checkout cannot be removed, force keeps the branch and a successful removal leaves the finder open. Check that the larger dot tracks keyboard and click navigation.
