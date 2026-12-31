<div align="center">

# Canvas Mind Map

### See the whole story. Write one section at a time.

Turn Obsidian notes, Word documents and bookmarked PDFs into mind maps.<br>
Follow a thread through an existing document or turn a handful of ideas into a Markdown note.

[Install in Obsidian](https://obsidian.md/plugins?id=canvas-mind-map) · [Download](https://github.com/Zenolzx/Canvas-Mind-Map/releases) · [User guide](docs/user-guide.en.md) · [简体中文](README.zh-CN.md)

![From spark to story, with Find the thread selected and its text open alongside the map](docs/images/overview-en.png)

</div>

**2.0 guide** · [Read and search](#follow-a-thread-through-a-long-note) · [Start a draft](#take-an-idea-from-the-margin-to-the-page) · [Export](#share-the-map-or-a-single-branch) · [Install and upgrade](#install-and-upgrade)

## Follow a thread through a long note

A wet umbrella. A man waiting outside a bookshop. Three rainy mornings. Halfway through a draft, where did you first mention the umbrella?

1. Right-click the note and choose **Open document mind map**. Click a heading to select it. Double-click to read the section beside the map.
2. Open **Search titles**, switch to **Full text** and type “umbrella”. Press <kbd>Enter</kbd> for the next match or <kbd>Shift</kbd> + <kbd>Enter</kbd> for the previous one. Even when two headings share a name, the map and the open side panel follow the same section.
3. Hold <kbd>Ctrl</kbd> or <kbd>Cmd</kbd> and click a heading to jump to the source.

![Double-clicking Find the thread opens the reader, which follows two more selections](docs/images/read-en.gif)

[View the complete map](docs/images/map-en.png) · For a long note, choose **Outline** to browse in document order or **Focus branch** to follow a single thread.

## Take an idea from the margin to the page

**Collect details.** Run **New Mind Map Document**. Keep the sound of the shutter and a handwritten note in **Ideas** until you know where they belong, then drag them onto the map.

![Three loose ideas parked beside the outline](docs/images/ideas-en.png)

**Try a different order.** Drag a chapter above, below or inside another. Its body and subheadings travel with it.

![Moving Read to a friend from the revision branch to the draft](docs/images/move-en.gif)

**Write the next scene.** Press Tab to add a child heading and Enter to confirm its name. Switch to **Writing** and describe the moment the man unfolds a note. When you're ready, choose **Create Note** to preview the Markdown and pick a folder.

![Adding The folded note and writing its opening line](docs/images/draft-en.gif)

## Keep the chapter in sight

The map makes room for the reader or editor. In narrow panes, the map sits above the text. Drag the divider to adjust the split or double-click it to reset.

When editing an existing Markdown note, double-click a heading to rename it. If expanding a branch puts a child outside the pane, the map pans without changing your zoom. Choose **Fit to view** for an overview.

<p align="center">
<img src="docs/images/writing-en.png" width="69%" alt="Writing beside a dark mind map">
<img src="docs/images/narrow-en.png" width="28%" alt="A narrow pane with the map above the editor">
</p>

## Share the map or a single branch

Choose **Export** in a document map to save a PNG or SVG. Check the node count in the preview before sharing.

| Export scope | What appears in the image |
|---|---|
| Entire structure | Every section, including folded descendants |
| Current branch | The selected heading and all its descendants |
| Visible structure | The structure after folding and focusing, including branches beyond the edge of the pane |

Static images omit fold arrows by default. To show which branches are folded, select **Include fold arrows (static)**.

## Install and upgrade

In Obsidian 1.7.7 or later, go to **Settings → Community plugins → Browse**. Search for **Canvas Mind Map**, install it and enable it. If you already have the plugin, check for updates in Community plugins.

**Before upgrading from 1.x**, export a backup using **Restore Composer Draft**. Version 2.0 removes the free-canvas interface and keeps the original canvas data in older drafts. Open a draft with standalone notes and choose **More → Extract old notes to Ideas** once per draft. Drawings and positions stay in the draft data. Native Obsidian Canvas integration remains available.

For manual installation, download `main.js`, `manifest.json` and `styles.css` from the [same release](https://github.com/Zenolzx/Canvas-Mind-Map/releases). For a new installation, place them in your vault’s `.obsidian/plugins/canvas-mind-map/` folder. To upgrade, replace those three files in the existing plugin folder, keep `data.json` and reload the plugin.

## File support and saving

| Source | What you can do |
|---|---|
| Markdown | Read by heading, reorganize sections and edit text. Edits to an existing note write back to the file. |
| DOCX | Read headings and edit supported headings and plain text. The first write backs up the original. Complex content is protected. |
| PDF | Browse bookmarks and jump to pages. Read-only, requires a usable bookmark outline. |
| Native Canvas | Work with Obsidian cards, connections and mind map layouts. |

**New drafts** live in plugin data. Once you create a Markdown note, the retained draft and the note are independent. Later changes to one do not sync to the other.

**Editing an existing note** writes back to the source file. If a heading changes outside the map, the plugin tries to keep your place and prompts you to find the section again if the match is unclear. If the file moves to the trash, writing stops. Copy any unsaved text, restore the file to its original path and choose **Open restored file**.

The screenshots show the desktop app, including the narrow pane layout. Mobile devices have not been tested separately. Availability of 2.0 features depends on the installed version.

[Full guide](docs/user-guide.en.md) · [Enhanced Canvas compatibility](docs/enhanced-canvas-compatibility.md) · [Report an issue](https://github.com/Zenolzx/Canvas-Mind-Map/issues)

## Acknowledgements and license

Early development migrated a limited set of Canvas interface integration implementations from [Enhanced Canvas](https://github.com/RobertttBS/obsidian-enhanced-canvas). This credit concerns those early integration implementations. The current mind-map model, layouts, Organic and Composer workspaces, document editing and visual design are developed and maintained in this project.

[MIT License](LICENSE). Original copyright notices for reused code are retained alongside this project's contributor notice.
