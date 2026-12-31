# Canvas Mind Map — workspace design

This is the current design specification. It replaces the former flat editorial-paper direction.

## Product direction

A workspace for three activities: reading an existing document, organizing ideas and writing
section bodies. The content is the visual centre. Material,
hierarchy and predictable controls give the workspace its identity.

Primary references: [Heptabase's workspace structure](https://wiki.heptabase.com/user-interface-logic),
[Milanote's visual project boards](https://milanote.com/),
[Craft's page styling](https://support.craft.do/hc/en-us/articles/10293992410780-Document-Styling),
[Xmind's complete themes](https://xmind.com/user-guide/custom-themes-new), and
[FigJam's creation tools](https://help.figma.com/hc/en-us/articles/1500004362321-Guide-to-FigJam).
These inform the design; no external UI or artwork is copied into the plugin.

## Workspace structure

Document navigation follows source order in every automatic layout. Organic and Composer
horizontal maps grow to the right; two-sided maps allocate contiguous source ranges to
the right and left, with both sides reading top to bottom. Native dual-axis layouts use
the same contiguous allocation; radial sectors follow source order clockwise from the top.
Subtree size must never reorder headings or select their side. Saved branch colours remain
stable, while legacy side assignments no longer override source order.

Organic's View menu contains layout, map/outline, auto-fit status and manual refresh. Reading
is a body-panel activity with breadcrumbs, source-order previous/next and a scoped reading
action. Search can target titles or full text and lists paths and excerpts. Long documents
default to a single-sided layout. Fit contains the entire visible map in the actual map pane,
including beside a reader. Auto-fit follows pane and folded-structure changes. Manual pan,
zoom, explicit navigation and editing pause it until the user chooses Fit or enables it in
View. No timeout silently resumes the camera. Saved workspace viewports preserve their mode;
legacy restored viewports default to manual.

Organic and Composer share an ordered outline using the same selection and folding state.
Wide flat outlines use temporary groups of twelve, without modifying source headings.
Export is one preview dialog with independent scope, format and themed-paper choices.
Full exports ignore temporary folding and focus; branch exports include the full selected
subtree; visible exports include the current displayed structure.

- Header: document name and save status at left, map and writing tabs in the centre,
  search/view/appearance/document actions at right. Save feedback is a live status region.
- Left: 260px ideas inbox, with a dedicated capture field, search and draggable idea cards.
- Centre: flexible map occupying all remaining pane height. Creation dock at bottom centre,
  scale/reset/fit controls at bottom right. The inbox entry remains at top left.
- Right: direct section body, limited to 480px and 55% of the pane, with a minimum of 280px.
  Return and pin actions sit above the ancestor path and a distinct current section title. The existing resize handle remains.
- Empty state: one root, a primary first-section action, template and rename guidance.
  A root with body text already contains work and keeps its body preview.
- Organic document views share the same theme, node renderer, reading/editor materials and appearance picker.
- Native Canvas retains its own interaction model and manually chosen node/edge colours.

The composer responds to **its own pane width**, using container queries rather than the app
window width. Opening the inbox or body closes the other. At 720px and below, the map
stays above the body. The divider adjusts height and remembers its own ratio, defaulting
to 45% for the map. Horizontal splits reserve 280–480px for the body.

A panel resize is independent of continuous auto-fit. Show the full structure when labels
remain at least 12px. Otherwise frame the selection and nearby branches. Manual navigation
cancels the saved pre-panel camera. Explicit Fit may go below the readability minimum.
Select with one click and open the reader with two. Double-click editable headings to rename.
Opening source requires a separate action. Preserve draft schema 1 legacy drawing data as
an archive. Copy old notes to the inbox only on request and persist the extraction marker.

Explicit branch focus may keep the smallest visible heading at least 12px on screen.
Explicit Fit always shows the entire visible structure, including beside the body. Closing
the body restores access to the whole canvas. Controls must pass hit-testing checks in narrow panes.

## Themes and material

New installations use Mineral paper with paper grain. Existing saved theme/material preferences
are retained. Legacy palette migrations remain valid.

| ID | Theme | Direction |
|---|---|---|
| ink | Mineral paper | warm mineral grey, deep green ink, teal action |
| slate | Midnight graphite | independent dark slate, soft light ink, pale green action |
| breeze | Forest mist | sage paper, forest ink, green accents |
| cinnabar | Terracotta | warm ivory with earthen red |
| violet | Muted lavender | light rose/lavender with plum accents |
| obsidian | Follow Obsidian | retain the active vault's colours |

Every named theme has a complete token set. Slate stays dark in a light host; the other themes
also have explicit dark-host variants. The branch palette has independent light/dark values.

The material stack contains a quiet colour field, peripheral contour lines and either paper grain,
dots or grid. The centre stays clear. Plain disables the decorative material. A vault background
image remains available through settings and replaces the procedural material, with adjustable
paper overlay strength. Materials are static and do not cause parallax or movement during edits.

Appearance is selected through previews of small complete diagrams. Changes preview in the
invoking pane; Cancel or Escape restores its settings. Apply saves the palette/material and updates
the other panes. Failed saves keep the chooser open and display a recoverable error.

## Nodes and hierarchy

Root, first-level topic and deeper topic are distinct. The root has a stronger theme-accent border,
large title and soft tint; first-level topics have a branch-coloured mark and subtle wash; deeper
topics use a translucent fill and faint boundary that strengthen on interaction. Text always uses the theme's foreground ink.
Branch colours are stable across edits, with one tapered curve per connection.

The shared type ladder is `[30, 21, 17, 15, 14, 13, 12]`, with the normal composer using 1x metrics
and compact density preserving that scale while reducing spacing. Layout measurement and SVG paint use the same typeface. The shared
radius ladder remains 4 / 6 / 9 / 14px. Selection, hover, search and drag targets have separate
states. Low zoom hides secondary creation/status marks.

SVG presentation attributes own baseline node fills, strokes, radii, type and branch marks.
CSS owns interaction states and workspace chrome. Export uses the same renderer and resolves
theme variables to concrete colours. Plain exports and optional themed-paper SVG/PNG exports
are choices in the export preview dialog. The portable themed-paper export is procedural; it does not embed
the user's custom photo background.

## Implementation ownership

- `styles.css`: shared scales, palette tables, materials, component states, one workspace shell
  block with its container rules, and appearance-gallery presentation.
- `src/appearance/AppearancePicker.ts`: scoped preview and apply/cancel lifecycle.
- `src/composer/ComposerView.ts`: explicit modes, drawer coordination, controls and viewport anchoring.
- `src/organic/OrganicMindMapRenderer.ts`: shared baseline node/branch presentation.
- `src/organic/OrganicExportService.ts`: portable exports and procedural export material.
- `src/design/*`: shared numeric geometry/type/branch values.

Use host icons and fonts. Avoid adding a separate navigation rail inside Obsidian. Keep a single
source for each token and replace obsolete rules when changing component ownership. No embedded
raster wallpaper payload or full-pane blur is required for the default design.

## Verification

`npm run build`, `npm run test:unit`, `npm run test:composer-browser`, and
`npm run test:writing-browser` cover source correctness and existing workflows.
`node scripts/run-workspace-design-browser.cjs` checks the theme chooser, Chinese content,
1440/1200/1024/900/720/480/360px panes, narrow panes inside wide windows and mutual drawer exclusion.

Review the generated screenshots at normal size, including empty, populated, writing, light,
dark and narrow states. Record deliberate baseline changes only after reviewing them. A real
Obsidian run is also required because fixture chrome cannot substitute for the host's styles.

Layout direction and density are independent. The View menu offers radial/horizontal and
comfortable/compact density. Legacy compact maps migrate to radial with compact density.
For overviews with more than 30 visible nodes and text below 12 screen pixels, a pane-level
hint offers readable node navigation or outline. Reading explicitly pauses auto-fit;
Fit continues to contain the entire visible map and resumes following. No document edits
or synthetic headings are needed to make a flat long document navigable.
