<div align="right">

[简体中文](user-guide.zh-CN.md) | **English**

</div>

# Canvas Mind Map

**Think in a mind map, create a Markdown note, and keep writing.**

Canvas Mind Map offers three workspaces: **Native Canvas** for native cards, **Organic** for existing Markdown, DOCX, and PDF files, and **Composer** for creating a new document from a blank mind map. Organic and Composer share the curved-branch renderer and layouts, but save to different sources.

Available in the **Obsidian Community Plugins directory**. [Open the plugin page](https://obsidian.md/plugins?id=canvas-mind-map) · [Download releases](https://github.com/Zenolzx/Canvas-Mind-Map/releases).

This README describes the current source. Features available in a packaged version are listed in its [release notes](https://github.com/Zenolzx/Canvas-Mind-Map/releases).

## Choose a mode

| Mode | Source and saving | Purpose | Entry point |
| --- | --- | --- | --- |
| Native Canvas | Native Canvas nodes and edges | Seven layouts, movable cards and native Canvas interaction | Generate a mind map from a Canvas Markdown, DOCX, PDF, or text card |
| Organic | An existing `.md`, `.docx`, or `.pdf` file | **View** reads/navigates all three; **Edit** writes to Markdown or DOCX | Right-click a supported file → **Open note in Organic mode**, or run that command |
| Composer | A plugin draft; no `.md` file until **Create Note** | Start blank or from a template, collect ideas, organize and write | Ribbon / command **New Mind Map Document**, or folder menu **New Mind Map Document here** |

For a new document, start with [Composer](#composer--new-mind-map-document). For an existing note, use [Organic Edit](#edit--mind-map-writing). For movable cards, follow [Native Canvas Quick Start](#native-canvas-quick-start). **View / Edit** are states inside Organic; Native's **title / body** choices control card content, not the workspace mode.

```text
New Mind Map Document → Composer draft → Create Note → Organic Edit ⇄ View
```

### Word and PDF sources

DOCX headings come from paragraph heading styles or outline levels. Organic Edit writes heading changes, section moves, additions, deletions, and plain-text direct bodies back to the original `.docx`. Direct bodies containing tables, images, fields, tracked changes, or rich formatting are read-only; moving a chapter retains its underlying Word blocks. DOCX undo/redo applies to the current editing session. Native Canvas generates and refreshes cards from DOCX but does not change the document.

PDF uses its bookmarks as the mind-map structure and extracts selectable page text for reading. Without bookmarks, the map has one document node. Scanned or protected PDFs that do not expose text cannot be mapped. PDF remains read-only in both modes. Legacy `.doc` and OCR are not supported.

### Organic reading and navigation

Organic opens in its own tab and never converts or overwrites a `.canvas` file. In View mode, a sole top-level heading becomes the center; otherwise the note name is used. Notes without headings show the note name. Initially the center (depth 0) and two descendant levels are visible. Click a heading to open its source line, including repeated headings; use the small +/− controls to fold branches. Folding preserves branch color, side, order and the clicked heading's screen position.

Drag the background to pan or scroll to zoom around the pointer. The toolbar keeps Search, Focus and View together; View contains layout, density, map/outline, auto-fit and refresh. Export, Fit and zoom remain directly accessible. With the background focused, arrow keys pan, +/− zoom and 0 fits the map. Headings and fold controls are keyboard accessible.

Organic automatically refreshes after source changes (500ms debounce), preserving matched heading state and the viewport. **Refresh** remains available. Heading identity is reconciled using section content and hierarchy; ambiguous edits safely discard unmatched state. Source navigation still checks for stale content before jumping.

Use **Search headings** or Ctrl/Cmd+F inside Organic to search titles or full text, including folded descendants, with section paths and excerpts. Enter/Shift+Enter moves between results; Esc clears search, and unmatched queries show **No results**. Right-click a heading to **Focus branch** or **Read this branch**. Focus shows its subtree and ancestor path; Reading follows Markdown order with ↑/↓ and smooth viewport movement. Search outside a focused branch temporarily suspends Focus and restores it when cleared. Temporary expansion does not overwrite manual folding.

View offers **Radial** and **Horizontal**, independently of **Comfortable / Compact** spacing. Compact keeps normal font sizes; legacy Compact layouts restore as Radial with compact density. Automatic layouts follow source order. Fold animations respect reduced motion. **Export** opens a preview with SVG/PNG, entire structure/selected branch/visible structure and themed-paper options. Entire and branch exports include folded descendants. Files are saved next to the source note with numbered filenames to avoid overwriting. PNG defaults to 2x; 1x/2x/3x are available in settings. Very large PNG dimensions are rejected with a suggestion to reduce scale or use SVG.

Folding, zoom, viewport center, Focus, Reading position, selection and layout are stored in plugin data by source path. Rename/move migrates saved state; deletion removes it. Multiple tabs interact independently; the most recent user interaction owns the saved state. Settings provide automatic refresh, remembered state/reset, default layout, animation/duration and PNG scale. **View** explores the note; **Edit** writes changes to the source Markdown and provides its own editing history.

New long documents open horizontally. Fit contains the whole visible map; small-text overviews offer Read current node or Outline. Outline shares selection and folding with the map; temporary section groups never modify the document. The reader provides breadcrumbs, previous/next section and reading in source order. Auto-fit follows pane and fold changes until manual navigation or editing pauses it. Fit resumes following. Restored viewports retain their saved framing.

## Composer / New Mind Map Document

### Start and write

1. Use **New Mind Map Document** in the ribbon or command palette. A folder's **New Mind Map Document here** action remembers that folder for the first note creation.
2. Rename **Untitled** with F2 / double-click. This is the document name, not automatically a Markdown H1 or a file.
3. Select a node and press Enter for a sibling, Tab for a child, or click the `+` shown on hover/focus. Type **inside the node**. Enter confirms without creating another node; press Enter again to start the next sibling. Tab while editing confirms and starts a child. Esc cancels the rename or the unfinished new node. Double-click / F2 edits an existing title in place.
4. Selection shows a one-line **direct body** preview at the bottom of the canvas. Click it (or **Add body…**) or press Ctrl/Cmd+Enter to open the right editor. The root body is the introduction. The editor stays closed until requested; **View → Body: Auto / Show / Hide**, Pin and the divider remain available.
5. Choose **Create Note**. The dialog separates **Destination** from **Content**: entering a name and existing vault folder shows the target `.md` path, while Idea and Inbox export choices appear only when the draft contains that content. Preview the Markdown if needed, then create the note. The current tab becomes **Organic Edit**.

The root suggests a filename, which can be changed independently in the create dialog. **Document name only** exports children as H1; **Use root as H1** exports the root as H1 and children as H2. Structural operations and root-behavior changes validate the complete subtree against H6. Create section headings as map nodes, rather than placing headings in a heading node's body.

### Organize ideas

- **Ctrl/Cmd+click** adds/removes a selection; **Shift+click** selects a visible range. Body editing applies to the primary selected node. Type changes apply to all selected non-root nodes.
- Right-click → **Create parent from selection** groups siblings and edits the new parent inline. **Duplicate** copies selected branches with fresh IDs. Both preserve bodies, metadata and descendants.
- Drag a node to move its **complete subtree**, or drag a multi-selection as a batch. The top/bottom of a target inserts **before/after** with an insertion line; its middle makes the branch a **child**, highlighted on the target. There is no three-choice popup. A larger exit region and boundary tolerance prevent small pointer movements from losing the target. Cycles, moving the root and excessive heading depth are rejected.
- Within a Composer session, adding or renaming headings keeps existing top-level branches on their assigned sides, preventing the map from jumping off screen when a second child heading is added.
- Drag to the canvas edge to pan or the Inbox edge to scroll. Esc cancels a drag. Existing promote/demote/reorder shortcuts remain; batch deletion still offers the keep-children choice. Each completed structural action is one undo step.
- The selected-node toolbar contains only `…`. Focus, node types, duplication and advanced branch actions live in the context menu; document properties, templates and export tools live in the global `…`. Redundant Add / Move menu entries have been removed.
- **Node type → Heading / Idea / Todo** remains an advanced option. Idea nodes retain a `?` prefix; Todo nodes retain clickable completion checkboxes. Newly created map nodes are headings.

### Ideas Inbox

Open **Ideas** for a docked Inbox that reduces the canvas width instead of covering the map. Toggling it preserves selection and zoom; the selected node stays at its screen position when space permits, with only the minimum pan needed to keep it visible. A narrow window keeps the panels side by side and allows horizontal scrolling.

- Type in **Capture an idea…** and press Enter to create a card and keep typing. Each card can hold a body and shows a one-line preview. Double-click / F2 renames its title inline.
- Pasting multiple lines reveals **As one idea** (first line is the title; remaining lines are the body) and **Split into lines** (one card per non-empty line). Batch creation is a single undo step.
- Search titles and bodies, Ctrl/Cmd-click or Shift-click to select cards, and drag to reorder. Card-to-card drag only sorts; it does not introduce new nesting. Parked subtrees show a descendant count and can be expanded for inspection.
- Drag a map branch into the Inbox to set it aside, retaining its type, descendants, body and metadata. Hover over the closed Ideas entry during a drag to open it.
- **Dragging an Inbox branch into the map adopts it:** every Idea in that branch becomes a Heading; existing headings and Todo completion states stay intact. Moving and adopting undo together. The advanced Idea type remains available through the node menu.

### Find and focus

**Search** or Ctrl/Cmd+F searches **Titles**, **Bodies**, or **Everything**, including folded and unsorted nodes. Enter / Shift+Enter cycles results; Esc closes search. **Focus** shows the selected branch and its ancestor path; **Show overview** restores the document. Search can temporarily show a result outside Focus without changing saved fold flags. The node menu also provides **Expand one level**, **Expand branch**, **Collapse branch**, and **Show to level…**.

### Writing tools

Use **New Composer from template** in the command palette, or **⋯ → New from template**, for Blank, Essay, Project Plan, Meeting Notes, Research Notes or Course Notes. Each opens a new draft. **⋯ → Duplicate draft** makes an independent copy, including bodies, types, properties and unsorted ideas.

**⋯ → Document properties** edits YAML frontmatter without `---` delimiters. It must be a YAML mapping; valid properties are placed before the introduction. **⋯ → Copy outline** copies a Markdown bullet outline, including Todo checkboxes and an Unsorted Ideas group. **⋯ → Document Info** shows counts; the status line stays focused on draft saving.

### Export and saving

**Create Note** checks structure and filenames, uses an existing vault folder, shows the destination path as you type, and never overwrites another note. The root-name suggestion and filename can differ. An empty export requires confirmation. **Preview Markdown** shows the same generated text used for creation.

| Content | Export behavior |
| --- | --- |
| Heading | Markdown heading followed by its direct body and children |
| Idea | Explicitly choose **Convert to headings**, **Convert to bullet items**, **Exclude idea branches**, or **Review individually** to change node types first |
| Todo | `- [ ]` or `- [x]` list item |
| Bullet / Todo branch | Descendants become nested list items, including nodes previously typed as headings; bodies remain inside their list items |
| Unsorted Ideas | Explicitly choose **Append to document** or **Exclude and keep draft** |

Excluding an Idea excludes its whole branch. Whenever any content is excluded, the complete draft remains available after note creation. Otherwise it is removed only after Organic Edit initializes successfully. Selection and folding transfer by generated source positions; nodes exported as list items select their nearest exported heading, or the document introduction.

**Draft saved** means plugin data is saved, not that a Markdown file exists. Drafts autosave after 500ms and survive tab closure. **Restore Composer Draft** reopens drafts and provides Rename / Duplicate / Delete plus recovery-data import. Close an open draft before deleting it from that list, or use its **Discard draft** menu. Save failures offer retry and copyable recovery data. Undo history belongs to the current editing session and is not restored after reopening.

### Composer shortcuts

| Key / gesture | Action |
| --- | --- |
| F2 / double-click | Rename the document or node |
| Enter / Tab (node selected) | Add sibling / child |
| Enter / Tab (title editing) | Confirm only / confirm and start a child |
| Esc (title editing / dragging) | Cancel the current title edit or drag |
| Shift+Tab / Alt+← | Promote |
| Alt+→ | Demote below the preceding sibling |
| Alt+↑ / Alt+↓ | Reorder siblings |
| Arrow keys | Navigate visible nodes / parent / first child |
| Delete | Delete selection; branches offer keep-children choice |
| Ctrl/Cmd+Z / Ctrl/Cmd+Shift+Z | Undo / redo, including body and batch changes |
| Ctrl/Cmd+Enter | Focus direct-body editor; Esc returns to the map |
| Ctrl/Cmd+F | Open Composer search while the map has focus |
| Background drag / wheel / `+` / `-` / `0` | Pan / zoom / zoom / fit |

Horizontal and Radial, with independent comfortable/compact density, reuse Organic's layout and renderer. Composer remembers layout, density and panel width defaults independently of Organic.

Composer, Inbox, draft management, templates and Create Note follow the plugin's **Automatic / English / 简体中文** language setting. Organic's View/Edit and Reader buttons, layout labels, and some status messages also use the selected language. Open Composer views update when the setting changes; command-palette names update after reloading the plugin. Existing titles and bodies are never translated. Draft schema version 1 remains compatible; unfinished inline titles are not autosaved until committed.

Composer also offers **Structured / Sketch** in the toolbar. Structured keeps automatic layout and outline editing. Sketch adds saved free placement: drag a heading or free note, double-click empty paper to add a free note, and use **Arrange layout** to clear manual heading positions. Use **Connect** and click two objects to add a dashed relationship without changing the outline; select a connection and press Delete to remove it. The small tool tray adds arrows, circles, highlights and text notes. Select and drag an annotation to move it, double-click a text note to edit it, or select and press Delete. Drag an Inbox idea onto the Sketch canvas to copy it into a free note; the Inbox original stays intact. Right-click a free note to convert it into a Markdown heading.
On desktop, Sketch keeps the body panel open so selecting a note does not shift the canvas. Close Body hides it until you choose to reopen it. Drawing and Connect tools return to Select after one completed action; Escape cancels the active tool.

Sketch positions, free notes, connections and annotations are saved with the Composer draft in plugin data (schema version 1 remains readable). They do not enter exported Markdown. If a created Markdown note still has separate canvas objects, the Composer draft is retained; its `createdPath` follows vault rename/move events. Composer is a draft-to-note workflow, so later edits to the created note in Organic are not synced back into that retained draft.

## Edit / Mind Map Writing

1. Right-click a Markdown note and choose **Open note in Organic mode**, or run that command with a note open.
2. Choose **Edit** at the top of the Organic view.
3. Click a heading to select its section. Double-click it or press **F2** to rename it; use **Enter** to add a sibling and **Tab** to add a child.
4. Write in the right-hand editor. It edits the selected heading's **direct body**, excluding child sections, and saves automatically to the same `.md` file.
5. Switch back to **View** to browse the map and jump to the source note.

Drag a heading to move its entire section, including its body and descendants. Drop targets offer **Before / Make child / After** with a preview. You can also promote, demote, or reorder sections with the keyboard. Operations that create cycles or exceed H6 are rejected. Deletion asks whether to remove the entire subtree or keep its body and promote its children.

### Editing shortcuts

These shortcuts apply while the **map has focus**:

| Key | Action |
| --- | --- |
| Double-click / F2 | Rename a heading inline |
| Enter / Tab | Add a sibling / child section |
| Shift+Tab or Alt+← | Promote a section |
| Alt+→ | Make it a child of the preceding sibling |
| Alt+↑ / Alt+↓ | Move before / after a sibling |
| ↑ / ↓ / ← / → | Select previous sibling / next sibling / parent / first child |
| Delete | Open the deletion dialog |
| Ctrl/Cmd+Enter | Focus the section body editor |
| Ctrl/Cmd+Z / Ctrl/Cmd+Shift+Z | Undo / redo a structural edit |

When creating headings inline, **Enter** confirms and starts another sibling; **Tab** confirms and starts a child. **Esc** cancels the draft. In the body editor, undo/redo edits text; **Esc** returns focus to the map. The editor supports Markdown highlighting and Ctrl/Cmd+B/I/K for bold, italic, and links.

Drag the divider to resize the body panel, or hide it through the more menu. The filename root provides access to text before the first heading and lets you add top-level sections; it does not rename the file. Mode and split-view state can be restored when reopening; undo history lasts only for the current session.

Edits update the original Markdown. If another editor has unsaved changes, save there first and refresh the map. External refreshes preserve unsaved body drafts; failed saves on closing offer draft recovery. Renaming headings does not update links in other notes. See the [Writing Mode guide (Chinese)](mind-map-writing-mode.md) for conflict handling and current editor/line-ending limitations.

The existing features below describe **Native Canvas**. Its title/body content options are separate from rendering modes.

## Features

- **One-click generation**: Generate a mind map from a Markdown note card or a text card containing headings. Supports H1–H6 headings.
- **Two content modes**: Title-only mode is ideal for reviewing structure, while body mode lets you read section content directly alongside the outline.
- **Seven layouts**: Radial, bidirectional horizontal, bidirectional vertical, and four one-way tree layouts: right, left, down, and up. Layouts can be switched at any time after generation.
- **Progressive expansion**: Collapse an entire branch, expand only the next level, or display the mind map up to a specified depth.
- **Links to the source note**: Heading cards generated from notes link directly to their corresponding sections. Text-source cards display headings directly.
- **Per-level appearance settings**: Customize width, height, color, and automatic height for the center node and each level. Individual nodes can also be adjusted separately.
- **Refresh from source**: Update the mind map after the original note structure changes while preserving manual edits to matching nodes. Confirmation is required before removing unmatched nodes.
- **Native Canvas experience**: Card editing, additional connections, undo, and redo remain available. Mind maps are stored directly in the Canvas, so the cards remain even if the plugin is disabled.

## Installation

### Method 1: Install from the Obsidian Community Plugins directory (Recommended)

1. Open Obsidian and go to **Settings → Community plugins**.
2. Click **Browse** and search for **Canvas Mind Map**.
3. Click **Install**, then click **Enable** after the installation is complete.

### Method 2: Manual Installation

1. Download `main.js`, `manifest.json`, and `styles.css` from the same version on the [GitHub Releases page](https://github.com/Zenolzx/Canvas-Mind-Map/releases).

2. Open your Obsidian vault directory and navigate to `.obsidian/plugins/`. Create a folder named `canvas-mind-map`:

   ```text
   .obsidian/plugins/canvas-mind-map/
   ```

3. Place `main.js`, `manifest.json`, and `styles.css` inside this folder. The final directory structure should look like this:

   ```text
   .obsidian/
   └── plugins/
       └── canvas-mind-map/
           ├── main.js
           ├── manifest.json
           └── styles.css
   ```

4. Reload Obsidian, go to **Settings → Community plugins**, find **Canvas Mind Map**, and enable it.

> If the plugin does not appear in the list, make sure all three files are located directly inside `.obsidian/plugins/canvas-mind-map/`, then restart Obsidian.

Requires **Obsidian 1.7.7 or later**.

Appearance has two independent axes. **Style preset** sets the hue; **Surface** sets the structure
painted under the map. Changing one never changes the other.

**Style preset:**

- **Mineral paper** is the default for new installations. **Forest mist**, **Terracotta**, and **Muted lavender** provide coordinated alternatives with dark-host variants.
- **Midnight graphite** stays dark even in a light Obsidian theme. **Follow Obsidian** uses the vault's own colours. Existing saved preferences are retained.

**Surface:** **Plain**, **Dots**, **Grid**, **Paper** (new-install default). Procedural grain, peripheral contours and subtle colour fields give the workspace its material. The appearance picker previews a complete diagram; Apply saves the choice, while Cancel restores it.

**Branch colours** controls how branches are dyed: **Distinct colour per branch** gives every top-level branch its own stable, desaturated hue on the connector, while **Single preset colour** holds the whole map to the preset's branch ink. Card labels are always the darkest ink, in both modes.

**Heading typeface** follows the vault by default; **Serif** opts into a serif display face.

**Background image** takes a vault-relative path and replaces the surface rather than layering over it. **Background strength** washes paper colour over the image so contrast is recoverable.

Root, first-level and deeper topics have distinct typography, fills and theme-aware boundaries. Branch colours also appear in first-level marks and subtle washes. SVG and PNG use the shared renderer; optional themed-paper exports include portable procedural material.

Canvas Mind Map runs independently and has been tested alongside the official Enhanced Canvas 1.0.33 source build: both loading orders, menus, folding, save/reopen, ordinary file-card property sync, and independently disabling either plugin passed in an isolated vault. Title maps use text cards; Enhanced Canvas does not turn edges between these text cards into note properties.

For the local Enhanced Canvas 1.0.29 modification containing an early mind-map engine, use “Migrate this map to Canvas Mind Map” in a legacy node's menu. Migration preserves node IDs, geometry, content, fold state and other data, supports native Canvas undo, and prevents the legacy engine from taking over the migrated graph. Existing maps are never migrated automatically. See the [compatibility notes](enhanced-canvas-compatibility.md) for tested versions and limits.

Canvas integration waits for each actual view to load, including views opened after startup. Native node menus use the host's Canvas menu event; rendering and persistence hooks are checked against each live instance and removed when it closes or the plugin unloads. An unopened Canvas does not trigger an incompatibility warning. These runtime checks do not imply that every historical Obsidian version or third-party plugin combination has been tested.

## Native Canvas Quick Start

1. Open a Canvas and add a Markdown note, or create a text card containing headings.
2. Select the card and right-click **Generate collapsible mind map**. You can also run the same command from the Command Palette.
3. Choose **Title only** or **Include body**, select a layout, and click **Generate**. The plugin remembers your most recent selection.
4. Click the **＋ / −** control below a node to expand or collapse its branch.

The default configuration is **Title only + Bidirectional horizontal layout**, displaying the mind map up to level 2. Saved layout preferences remain respected.

If the source contains only one top-level heading, that heading becomes the center node. If there are multiple top-level headings, they are arranged around the note center.

Generating a mind map replaces the source card and reconnects existing external edges to the new center node. The operation can be reverted with Undo.

### Adjusting the Mind Map

Open the context menu on any mind map node to:

- Navigate using **Return to center / Focus branch / Show overview / Search titles**.
- **Expand / Collapse** groups progressive expansion, branch collapse and show-to-level actions.
- **Layout** groups layout switching and relayout.
- **Appearance** groups node appearance, level templates, branch appearance and restoring a node template.
- **Refresh from source note** synchronizes the heading structure. Existing Command Palette actions remain available.

Each mind map stores its layout independently.

All seven layouts pack complete subtrees using actual card dimensions and progressively shorter base gaps. Radial layout allocates sectors by subtree weight. Expansion fixes the clicked card and its ancestor path and arranges its descendants; other first-level branches and ordinary Canvas cards remain in place. Subtrees can extend outward to avoid obstacles. Explicit relayout rearranges the entire map and replaces manual positions.

New maps use branch colors: descendants and native edges inherit their first-level branch's palette identity. Title mode also uses lightweight cards and typography hierarchy; body mode retains its reading space. Existing maps are unchanged on load: use **Relayout** for improved geometry and **Options → Apply branch appearance (keep customizations)** for the new appearance. Manual card colors, dimensions and edge colors are preserved. **Restore level template** resets a single card. Native curves remain rendered by Obsidian.

During refresh, if an existing node cannot be matched—for example because a heading was deleted, renamed, moved to another parent, or duplicated—the plugin displays a confirmation dialog before applying the changes.

## Build from Source

Node.js and npm are required:

```sh
npm install
npm run build
```

The production build checks TypeScript and generates `main.js`. Copy it with `manifest.json` and `styles.css` into your vault's plugin directory. For development, `npm run dev` rebuilds on source changes; stop it with Ctrl+C.

`npm test` runs the complete suite: model and parser regressions (`test:unit`), then the headless-browser suites (`test:browser`) that exercise Composer, Sketch, Organic Edit and the writing workspace against simulated Obsidian APIs. `test:unit` alone is the fast path while iterating. Playwright is a devDependency; the browser suites locate it and a Chromium-based browser automatically, and skip with a clear message when neither is available. Set `CMM_PLAYWRIGHT` or `CMM_BROWSER` to override either, or `CMM_REQUIRE_BROWSER=1` to make a missing browser a failure (which is what CI does).

Three extra guards protect presentation work. The browser suites compare screenshots against committed baselines in `baselines/` and fail past a calibrated pixel tolerance, writing an annotated diff to `tmp/visual-diffs/`; re-record with `CMM_UPDATE_BASELINES=1` when a visual change is intended. Those baselines are **platform-scoped**: glyph rasterisation and font fallback differ per OS, so each baseline records the platform it was captured on in `baselines/environment.json` and a capture from another platform is a loud skip rather than a false regression (`CMM_REQUIRE_VISUAL=1` compares anyway). Because a small property change can shift fewer pixels than gesture jitter, `verify-render-contract.cjs` additionally asserts card radius, theme-aware cards, the root sheet header, the single tapered connector and font metrics at the DOM level, and that `styles.css` never overrides them. `verify-design-tokens.cjs` keeps one owner per value: hex literals and raw `font-size` declarations may only appear in the token layers, every palette must declare its full set in both themes, the TypeScript radius and branch-palette mirrors must equal their CSS counterparts, and `main.js` must stay inside a size budget so an image payload cannot creep back in. `verify-layout-composition.cjs` ratchets layout reach spread, sibling gaps and aspect ratio. None of these replace checking a real vault.

## Feedback

Report bugs and suggestions through [GitHub Issues](https://github.com/Zenolzx/Canvas-Mind-Map/issues). Include your Obsidian and plugin versions, rendering mode, View/Edit mode, layout, reproduction steps, and a shareable minimal note.

## Credits and License

During early development, Canvas Mind Map migrated a limited set of Canvas interface integration implementations from [Enhanced Canvas](https://github.com/RobertttBS/obsidian-enhanced-canvas). This acknowledgement concerns that early integration code. The current mind-map model, layouts, Organic and Composer workspaces, document editing, and visual design are developed in this project. Thanks to the original author and contributors.

Licensed under the [MIT License](../LICENSE). Original copyright notices for reused code are retained.
