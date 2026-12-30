# Undo and redo: how much work is it?

Investigated on 30 December 2026, by reading the code at `bde25d1`.

> **Update, 30 December 2026:** part 1 is built, in `src/lib/history.ts` and `src/lib/store.ts`. Part 2, undoing deletions, is not. The rest of this page is the original investigation.

## Short answer

Undo and redo for edits inside a project is a **small** job: about 150 lines in five files, with no new dependency and no change to saved data. It is comparable in size to giving each canvas its own ellipse. If Claude does it, expect roughly 10 minutes, including testing in the browser. These sizes are estimates.

Undoing the **deletion** of a project, photo or logo is a separate, **medium** job, about as much work again. Files are really deleted today, so that has to change first.

**Recommendation:** build the first part now. Deletions already ask for confirmation, so they can wait.

## Why the first part is small

- **One way in.** Every edit to a project goes through a single function, `change()` in `src/lib/store.ts`. That covers the sliders, checkboxes, ellipse handles, photo order, names and reset, and also changes by an AI agent. History can be recorded there, without touching each control.
- **Edits never overwrite the old version.** Each one makes a new project object, so keeping the previous object is enough to go back.
- **Projects are light.** They hold the ids of photos and logos, not the files. A new project is about 1.2 KB, so 100 steps take very little memory.
- **The previews follow by themselves.** They already redraw whenever the project changes.

## What would be undoable

| Action | Part 1 | Part 2 |
| --- | --- | --- |
| Options, sliders, checkboxes | Yes | |
| Ellipse handles, and copying an ellipse to the other two | Yes | |
| Choosing, swapping, reordering and removing photos | Yes | |
| Choosing a logo, and logo size | Yes | |
| Project name and customer name | Yes | |
| Reset all options | Yes | |
| Changes by an AI agent | Yes | |
| Deleting a photo, logo or project | | Yes |
| Uploading files | | Optional |

The playhead, sound, loop, open folder and chosen shape are not edits, so undo should leave them alone. The sizes ticked under Export are not saved with the project, and would stay out too.

## Part 1: edits inside a project

1. **Record history** in `src/lib/store.ts`. Keep a list of earlier versions and a list of undone ones for each project, up to 100 steps. A new edit clears the undone ones.
2. **Group continuous edits.** This is the part that needs the most care. Dragging a slider or a handle, or typing a name, calls `change()` many times. Without grouping, undo would move a slider back one notch at a time. Changes to the same setting become one step until the pointer is released, or until a short pause when typing or using the keyboard.
3. **Restore correctly.** Going back also has to save the project, load its photos and logo again, and update the name on the cursors.
4. **Add the controls.** Two buttons with undo and redo icons, turned off when there is nothing to undo, plus Ctrl+Z, and Ctrl+Shift+Z or Ctrl+Y (Cmd on a Mac). The key handler in `src/components/Canvas.tsx` ignores all Ctrl combinations today.
5. **Treat one agent request as one step.** `update_clip` in `src/lib/agent.ts` can call `change()` up to four times.

### Things to watch for

- **Deleted files.** Deleting a photo empties its place in every project (`dropAssets()`). The same must happen in the history. Otherwise undo could bring back a photo that no longer exists, and the app would still say the project is ready to export.
- **Text fields.** Browsers have their own undo while someone types. The app should leave Ctrl+Z to the browser inside a text field, and use its own everywhere else.
- **Open dialogs.** The shortcuts should do nothing while a dialog is open, as with the current ones.

## Part 2: deletions

Deleting removes the file from the browser's storage and from memory straight away. Deleting a project also removes everything in its folder. To undo that:

1. Mark files and projects as deleted instead of removing them, and hide them everywhere.
2. Remove them for good later, for example the next time the app opens.
3. Remember which projects used a deleted file, so that undo puts it back in each of them.
4. Decide how it appears. A message such as "Project deleted. Undo" suits this better than Ctrl+Z, because the project is no longer open.

The confirmation dialogs could then go, at least for photos and logos. The risk is higher than in part 1, because a mistake here could lose someone's uploads or fill up their storage.

## Library or our own code?

[zundo](https://github.com/charkour/zundo) adds undo to Zustand, which the app already uses, and version 2.3.0 supports the installed Zustand 5. It is not a good fit here. It keeps one history for the whole store, while the app needs one for each project. Grouping, reloading photos and handling deleted files would still be our own code. What it would save is about 30 lines.

## Choices to make

| Question | Suggestion |
| --- | --- |
| Does history survive closing the app? | No. It lasts until the page is closed or reloaded, as in most editors. |
| Is there one history, or one for each project? | One for each project, so undo never changes a project that is not open. |
| Where do the buttons go? | At the top of the Options panel, next to reset. |

## Checks when it is built

- One slider drag, one handle drag and one typed name are each one step.
- Undo and redo work after reset, photo reordering, a logo change and an agent edit.
- Switching projects keeps their histories apart.
- Deleting a photo and then undoing never brings back a missing file.
- Playback is as smooth as before.
