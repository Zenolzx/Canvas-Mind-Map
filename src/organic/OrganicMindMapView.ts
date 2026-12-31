import { PaneViewport, bindDivider } from './PaneViewport';
import { ReadabilityHint, readNode } from './ReadabilityHint';
import { Component, ItemView, MarkdownRenderer, Menu, Notice, Platform, Scope, TFile, WorkspaceLeaf } from 'obsidian';
import { buildMindMapModel, MindMapModel } from '../core/MindMapModel';
import { t } from '../i18n';

import { OrganicLayoutEngine, OrganicLayoutResult } from './OrganicLayoutEngine';
import { DEFAULT_SURFACE, OrganicMindMapRenderer, svgElement } from './OrganicMindMapRenderer';
import { OrganicViewState, SavedOrganicState, sourceFingerprint } from './OrganicViewState';
import { OrganicViewportController } from './OrganicViewportController';
import type { OrganicStateStore } from './OrganicStateStore';
import { normalizeOrganicSettings, OrganicSettings } from '../settings';
import type { AppearancePreset, BranchColourMode } from '../settings';
import { OrganicAutoRefreshController } from './OrganicAutoRefreshController';
import { OrganicIdentity, reconcileOrganicModel } from './OrganicNodeIdentity';
import { OrganicInteractionController } from './OrganicInteractionController';
import { OrganicToolbar } from './OrganicToolbar';
import { OrganicExportService } from './OrganicExportService';
import { OrderedOutline } from './OrderedOutline';
import { ViewportFitPolicy } from './ViewportFitPolicy';
import { openOrganicExport } from './OrganicExportDialog';
import { DocumentStructure, DocumentStructureParser, projectDocumentMindMap, DOCUMENT_ROOT } from '../document';
import { MindMapWritingController, countWritingWords } from '../writing/MindMapWritingController';
import { ObsidianDocumentHost } from '../writing/ObsidianDocumentHost';
import { binaryFingerprint, readSourceDocument, SourceDocument, supportedSource } from '../formats/SourceFormats';
import { DocxEditor } from '../formats/DocxEditor';
import { DocxWritingController } from '../writing/DocxWritingController';
import { captureWritingView, restoreWritingView } from '../writing/WritingViewSnapshot';

export const ORGANIC_VIEW = 'canvas-mind-map-organic';

/** View lifecycle and orchestration; source and reading state never enter Canvas data. */
export class OrganicMindMapView extends ItemView {
    private file?: TFile;
    private sourceText = '';
    private external?: SourceDocument;
    private sourceLeaf?: WorkspaceLeaf;
    private model?: MindMapModel;
    private result?: OrganicLayoutResult;
    private state = new OrganicViewState();
    private stateOwner = {};
    private interaction = new OrganicInteractionController(this.state);
    private toolbar?: OrganicToolbar;
    private outline?: OrderedOutline;
    private outlineVisible = false;
    private readability?: ReadabilityHint;
    private readerScroll = new Map<string, number>();
    private readerNode?: string;
    private exporting = false;
    private viewport = new OrganicViewportController();
    private sourcePath?: string;
    private fingerprint = '';
    private identities: OrganicIdentity[] = [];
    private autoRefresh?: OrganicAutoRefreshController;
    private transformFrame?: number;
    private resizeObserver?: ResizeObserver;
    private layoutEpoch = 0;
    private layoutKey = '';
    /** Root chosen for the open document; decided once per load, never per edit. */
    private refreshIds?: Map<string, string>;
    private writingRootId?: string | null;
    private searchViewport?: SavedOrganicState['viewport'];
    private fitPolicy = new ViewportFitPolicy();
    private autoFitFrame?: number;
    private get collapsed() { return this.state.collapsed; }
    private set collapsed(value: Set<string>) { this.state.collapsed = value; }
    private svg!: SVGSVGElement;
    private scene!: SVGGElement;
    private status!: HTMLElement;
    private get scale() { return this.viewport.scale; }
    private set scale(value: number) { this.viewport.scale = value; }
    private get offset() { return this.viewport.offset; }
    private set offset(value: { x: number; y: number }) { this.viewport.offset = value; }
    private revision = 0;
    private closed = false;
    private measure!: (text: string, size: number, weight: number) => number;
    private renderer = new OrganicMindMapRenderer();
    private engine = new OrganicLayoutEngine();
    private writing?: MindMapWritingController;
    private docxWriting?: DocxWritingController;
    private writingLayout?: HTMLElement;
    private editorPane?: HTMLElement;
    private readerPane?: HTMLElement;
    private readerComponent?: Component;
    private readerDocument?: DocumentStructure;
    private readerKey = '';
    private readerVisible = false;
    private readerButton?: HTMLButtonElement;
    private modeButton?: HTMLButtonElement;
    private viewModeButton?: HTMLButtonElement;
    private splitRatio = .65;
    private stackedRatio = .45;
    private pane = new PaneViewport();
    private editorVisible = true;
    private switchingMode = false;
    private pendingWritingState?: unknown;
    private requestedWritingMode?: boolean;
    constructor(leaf: WorkspaceLeaf, private store?: OrganicStateStore,
        private settings: () => OrganicSettings = () => normalizeOrganicSettings({}), private documentHost?: ObsidianDocumentHost,
        private appearance: () => AppearancePreset = () => 'obsidian', private applyAppearance?: (element: HTMLElement) => void,
        private branchColour: () => BranchColourMode = () => 'palette', private showAppearance?: (target: HTMLElement) => void) { super(leaf); }
    getViewType(): string { return ORGANIC_VIEW; }
    getDisplayText(): string { return this.file ? `${this.file.basename} · Organic` : 'Organic Mind Map'; }
    getIcon(): string { return 'git-fork'; }
    getState(): Record<string, unknown> { return { viewport: this.viewport.snapshot(this.svg.clientWidth || 800, this.svg.clientHeight || 600), file: this.sourcePath, writing: this.isWriting, stackedRatio: this.stackedRatio, splitRatio: this.splitRatio,
        editorVisible: this.editorVisible, readerVisible: this.readerVisible, outline: this.outlineVisible, autoFit: this.fitPolicy.enabled, writingState: this.writing ? captureWritingView(this.writing.document, this.state,
            this.viewport.snapshot(this.svg.clientWidth || 800, this.svg.clientHeight || 600)) : this.pendingWritingState }; }
    async setState(state: { file?: string; writing?: boolean; stackedRatio?: number; splitRatio?: number; editorVisible?: boolean; readerVisible?: boolean; outline?: boolean; autoFit?: boolean; viewport?: SavedOrganicState['viewport']; writingState?: unknown; composerLayout?: SavedOrganicState['layout'] }, result: { history: boolean }): Promise<void> {
        this.pane.reset();
        this.stackedRatio = Number.isFinite(state.stackedRatio) ? Math.max(.3, Math.min(.7, state.stackedRatio!)) : .45;
        this.outlineVisible = state.outline === true;
        if (Number.isFinite(state.splitRatio)) this.splitRatio = Math.max(.25, Math.min(.8, state.splitRatio!));
        this.editorVisible = state.editorVisible !== false;
        if (typeof state.readerVisible === 'boolean') this.readerVisible = state.readerVisible;
        this.pendingWritingState = state.writingState;
        this.requestedWritingMode = state.writing;
        if (typeof state.file === 'string') {
            this.sourcePath = state.file;
            // A new document gets a fresh root decision; a re-read of the same one must keep it.
            this.writingRootId = undefined;
            const file = this.app.vault.getAbstractFileByPath(state.file);
            if (file instanceof TFile && supportedSource(file)) await this.loadSource(file);
            else this.sourceDeleted(state.file);
        }
        if (this.pendingWritingState && !this.writing) {
            await this.toggleWriting();
            if (!state.writing && this.isWriting) await this.toggleWriting();
        }
        await super.setState(state, result);
        if (typeof state.writing === 'boolean' && state.writing !== this.isWriting) {
            await this.toggleWriting();
        }
        this.requestedWritingMode = undefined;
        if (state.composerLayout && ['organic-horizontal', 'organic-radial', 'compact-organic'].includes(state.composerLayout)) {
            this.state.layout = state.composerLayout === 'compact-organic' ? 'organic-radial' : state.composerLayout;
            if (state.composerLayout === 'compact-organic') this.state.density = 'compact';
            this.layoutKey = '';
            this.draw();
        }
        if (Number.isFinite(state.splitRatio)) this.splitRatio = Math.max(.25, Math.min(.8, state.splitRatio!));
        if (typeof state.readerVisible === 'boolean') this.readerVisible = state.readerVisible;
        this.applySplit();
        const viewport = state.viewport;
        if (viewport && Number.isFinite(viewport.zoom) && viewport.zoom >= .001 && viewport.zoom <= 4 &&
            Number.isFinite(viewport.center?.x) && Number.isFinite(viewport.center?.y)) {
            this.fitPolicy.pause();
            this.scale = viewport.zoom;
            this.viewport.center(viewport.center, this.svg.clientWidth || 800, this.svg.clientHeight || 600); this.transform();
        }
        if (state.autoFit === true) { this.fitPolicy.resume(); this.queueAutoFit(); }
        else if (state.autoFit === false) this.fitPolicy.pause();
        if (state.composerLayout) this.remember();
    }
    sourceRenamed(oldPath: string, path: string): void {
        if (this.sourcePath !== oldPath && !this.sourcePath?.startsWith(oldPath + '/')) return;
        this.sourcePath = path + this.sourcePath.slice(oldPath.length);
        if (this.model) {
            this.model.sourceFile = this.sourcePath;
            for (const node of this.model.nodes) node.source.file = this.sourcePath;
        }
        this.app.workspace.requestSaveLayout();
        if (this.writing) { void this.writing.sourceRenamed(this.sourcePath); return; }
        if (this.file) void this.loadSource(this.file, false);
    }
    private missingSource = false;
    sourceDeleted(path: string): void {
        if (this.sourcePath !== path && !this.sourcePath?.startsWith(path + '/')) return;
        if (this.missingSource) return;
        this.revision++; this.autoRefresh?.cancel(); this.file = undefined;
        this.missingSource = true;
        const reason = t('源文件已移除，写入已停止。请从回收站恢复到原路径。');
        this.writing?.invalidate(reason);
        this.docxWriting?.invalidate();
        this.readerComponent?.unload();
        this.contentEl.addClass('cmm-source-missing');
        const alert = this.contentEl.createDiv({ cls: 'cmm-source-recovery', attr: { role: 'alert' } });
        alert.createEl('strong', { text: reason });
        alert.createEl('code', { text: this.sourcePath });
        const draft = this.writing?.editor.dirty ? this.writing.editor.raw : this.docxWriting?.unsavedText;
        if (draft !== undefined) {
            const text = alert.createEl('textarea');
            text.readOnly = true; text.value = draft;
            const copy = alert.createEl('button', { text: t('复制未保存正文') });
            copy.onclick = async () => {
                try { await navigator.clipboard.writeText(draft); copy.textContent = t('已复制'); }
                catch { text.select(); copy.textContent = t('复制失败，请手动复制'); }
            };
        }
        alert.createEl('button', { text: t('打开恢复的文件'), cls: 'mod-cta' }).onclick = () => {
            const file = this.app.vault.getAbstractFileByPath(this.sourcePath!);
            if (!(file instanceof TFile)) { new Notice(t('无法读取原笔记，请确认文件仍然存在。')); return; }
            void this.app.workspace.getLeaf('tab').setViewState({ type: ORGANIC_VIEW, active: true, state: { file: file.path } });
        };
    }
    /**
     * The pane size, or undefined before it has been laid out. A fabricated fallback must never
     * reach persisted state: the saved viewport stores a centre derived from the size, so
     * guessing 800x600 would restore the map at a wrong origin on the next open.
     */
    private measuredSize(): { width: number; height: number } | undefined {
        const width = this.svg?.clientWidth ?? 0, height = this.svg?.clientHeight ?? 0;
        return width > 0 && height > 0 ? { width, height } : undefined;
    }
    private remember(userAction = true): void {
        if (userAction) this.app.workspace.requestSaveLayout();
        if (!this.file || !this.model || !this.store) return;
        // Without a measured pane there is nothing meaningful to record; keep the previous snapshot.
        const size = this.measuredSize();
        if (!size) return;
        const snapshot: SavedOrganicState = { fingerprint: this.fingerprint, identities: this.identities, collapsed: [...this.collapsed],
            viewport: this.interaction.focusPaused && this.searchViewport ? this.searchViewport : this.viewport.snapshot(size.width, size.height),
            focusNode: this.state.focusNode, reading: { ...this.state.reading },
            readerVisible: this.readerVisible, splitRatio: this.splitRatio, selectedNode: this.state.selectedNode, density: this.state.density, layout: this.state.layout, branchStyles: this.state.branchStyles,
            writing: this.writing ? { enabled: this.isWriting, splitRatio: this.splitRatio, editorVisible: this.editorVisible,
                snapshot: captureWritingView(this.writing.document, this.state, this.viewport.snapshot(size.width, size.height)) } :
                this.docxWriting ? { enabled: this.isWriting, splitRatio: this.splitRatio, editorVisible: this.editorVisible } : undefined };
        if (userAction) this.store.put(this.file.path, snapshot, this.stateOwner);
        else this.store.sync(this.file.path, snapshot, this.stateOwner);
    }

    async onOpen(): Promise<void> {
        this.closed = false;
        this.scope = new Scope(this.app.scope);
        this.scope.register(['Mod'], 'f', event => {
            if ((event.target as Element | null)?.closest('input, textarea, select, [contenteditable="true"]')) return;
            this.openSearch(); return false;
        });
        this.autoRefresh = new OrganicAutoRefreshController(async () => {
            if (this.file) await this.loadSource(this.file, false);
        }, () => this.settings().autoRefresh, () => { this.revision++; },
            500, () => new Notice(t('自动刷新失败，请手动刷新导图。')),
            () => this.contentEl.ownerDocument?.defaultView ?? window);
        // Each loaded view owns its invalidation even when other workspace leaves are deferred.
        this.registerEvent(this.app.vault.on('delete', file => this.sourceDeleted(file.path)));
        this.registerEvent(this.app.vault.on('modify', file => {
            if (!this.missingSource && file.path === this.sourcePath) {
                if (!this.isWriting && this.status) {
                    this.status.empty(); this.status.createSpan({ text: t('来源已更新') });
                    this.status.createEl('button', { text: t('重新加载') }).onclick = () => { void this.refresh(); };
                }
                this.autoRefresh?.changed();
            }
        }));
        this.outline = undefined; this.readability = undefined;
        this.contentEl.empty(); this.contentEl.addClass('cmm-organic-view');
        // Touch devices have no hover, so toolbar controls get larger targets.
        if (Platform.isMobile) this.contentEl.addClass('is-touch');
        this.contentEl.dataset.cmmAppearance = this.appearance();
        this.applyAppearance?.(this.contentEl);
        this.toolbar = new OrganicToolbar(this.contentEl, {
            search: (query, scope) => { if (!this.model) return; this.interaction.search.scope = scope ?? 'title'; this.interaction.search.update(this.model, query); void this.searchJump(); },
            outline: () => { this.outlineVisible = !this.outlineVisible; this.draw(); this.adjustPane(); this.revealSelection(); this.app.workspace.requestSaveLayout(); },
            autoFit: () => this.fitPolicy.enabled,
            toggleAutoFit: () => { if (this.fitPolicy.enabled) { this.fitPolicy.pause(); this.transform(); } else this.resumeAutoFit(); this.app.workspace.requestSaveLayout(); },
            next: delta => { this.interaction.search.move(delta); void this.searchJump(); },
            selectResult: id => { this.interaction.search.index = this.interaction.search.results.indexOf(id); void this.searchJump(); },
            clearSearch: () => this.clearSearch(),
            focus: () => this.focusBranch(this.state.focusNode ? null : this.state.selectedNode ?? this.model?.rootId ?? null),
            refresh: () => { void this.refresh(); },
            fit: () => this.resumeAutoFit(), zoom: factor => this.zoom(factor),
            density: () => this.state.density, setDensity: value => { this.state.density = value; this.draw(); this.resumeAutoFit(); },
            layout: style => { this.state.layout = style; this.draw(); this.resumeAutoFit(); },
            appearance: this.showAppearance ? () => this.showAppearance?.(this.contentEl) : undefined,
            export: () => openOrganicExport(this.app, el => this.applyAppearance?.(el), scope => {
                if (!this.model) return undefined;
                if (scope === 'visible') return this.result;
                const ids = scope === 'branch' ? this.interaction.subtree(this.state.selectedNode ?? this.model.rootId) : undefined;
                const rootId = scope === 'branch' ? this.state.selectedNode ?? this.model.rootId : this.model.rootId;
                const nodes = this.model.nodes.filter(node => !ids || ids.has(node.id)).map(node => ({ ...node, parentId: node.id === rootId ? undefined : node.parentId }));
                const model = { ...this.model, rootId, nodes };
                return this.engine.layout(model, { collapsed: new Set(), measureText: this.measure, style: this.state.layout, density: this.state.density, branchStyles: this.state.branchStyles });
            }, (format, themed, result, markers) => this.exportMap(format, themed, result, markers)),
        });
        this.status = this.toolbar.status;
        const writingActions = this.contentEl.createDiv({ cls: 'cmm-writing-toolbar' });
        this.status.before(writingActions);
        this.viewModeButton = writingActions.createEl('button', { text: t('查看'), attr: { 'aria-pressed': 'true' } });
        this.viewModeButton.onclick = () => { if (this.isWriting) void this.toggleWriting(); };
        this.modeButton = writingActions.createEl('button', { text: t('编辑'), attr: { 'aria-pressed': 'false' } });
        this.modeButton.onclick = () => { if (!this.isWriting) void this.toggleWriting(); };
        this.readerButton = writingActions.createEl('button', { text: t('显示阅读器'), cls: 'cmm-reader-toggle' });
        this.readerButton.onclick = () => {
            this.readerVisible = !this.readerVisible; this.applySplit(); this.remember();
        };
        const action = (text: string, run: () => unknown) => {
            const button = writingActions.createEl('button', { text, cls: 'cmm-writing-only' });
            button.onclick = () => { void run(); };
        };
        action(t('添加章节'), () => this.writingCommand('sibling'));
        action(t('更多…'), () => {
            const menu = new Menu();
            menu.addItem(item => item.setTitle(t('撤销')).onClick(() => { this.writingCommand('undo'); }));
            menu.addItem(item => item.setTitle(t('重做')).onClick(() => { this.writingCommand('redo'); }));
            menu.addItem(item => item.setTitle(t('显示 / 隐藏正文')).onClick(() => {
                this.editorVisible = !this.editorVisible; this.applySplit(); this.app.workspace.requestSaveLayout();
            }));
            const rect = writingActions.getBoundingClientRect(); menu.showAtPosition({ x: rect.left, y: rect.bottom });
        });
        const document = this.contentEl.ownerDocument;
        this.svg = svgElement(document, 'svg', { class: 'cmm-organic-surface', role: 'group',
            'aria-label': 'Organic Mind Map', tabindex: 0 });
        this.scene = svgElement(document, 'g'); this.svg.append(this.scene); this.contentEl.append(this.svg);
        const context = document.createElement('canvas').getContext('2d')!;
        const computed = document.defaultView!.getComputedStyle(this.contentEl);
        // Measurement and paint must use the same face, including the optional serif display face.
        const family = computed.getPropertyValue('--cmm-font-display').trim() || computed.fontFamily;
        this.measure = (text, size, weight) => {
            context.font = `${weight} ${size}px ${family}`; return context.measureText(text).width;
        };
        this.svg.setCssStyles({ fontFamily: family });
        this.resizeObserver = new ResizeObserver(() => {
            this.adjustPane();
            this.transform(); this.queueAutoFit(); this.remember(false);
        });
        this.resizeObserver.observe(this.svg);
        this.svg.addEventListener('pointerdown', () => this.pane.interrupt(), true);
        this.svg.addEventListener('keydown', event => {
            if (event.key !== 'Enter' || this.isWriting || event.defaultPrevented || event.target !== this.svg) return;
            const id = this.state.selectedNode ?? this.model?.rootId;
            if (id) { event.preventDefault(); this.readSection(id); }
        });
        this.svg.addEventListener('dblclick', event => {
            if (this.isWriting || event.ctrlKey || event.metaKey) return;
            const id = (event.target as Element).closest('[role=link]')?.closest('[data-node-id]')?.getAttribute('data-node-id');
            if (id) { event.preventDefault(); this.readSection(id); }
        });
        // Pointer tracking distinguishes mouse pan, touch/pen pan and two-finger pinch. The
        // previous handler started a pan for any pointerdown, so a second finger fought the
        // first and zooming on a tablet was impossible.
        const active = new Map<number, { x: number; y: number }>();
        let pinch: { distance: number; midpoint: { x: number; y: number } } | undefined;
        const localPoint = (event: PointerEvent) => {
            const rect = this.svg.getBoundingClientRect();
            return { x: event.clientX - rect.left, y: event.clientY - rect.top };
        };
        /** The two-pointer geometry used by the pinch handler; only called with two pointers. */
        const twoPointers = (): [{ x: number; y: number }, { x: number; y: number }] | undefined => {
            const points = [...active.values()];
            const first = points[0], second = points[1];
            return first && second ? [first, second] : undefined;
        };
        const midpointOf = (points: [{ x: number; y: number }, { x: number; y: number }]) =>
            ({ x: (points[0].x + points[1].x) / 2, y: (points[0].y + points[1].y) / 2 });
        const distanceOf = (points: [{ x: number; y: number }, { x: number; y: number }]) =>
            Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
        this.svg.addEventListener('pointerdown', event => {
            if (event.button !== 0 || (event.target as Element).closest('[role="link"], [role="button"]')) return;
            active.set(event.pointerId, { x: event.clientX, y: event.clientY });
            this.svg.setPointerCapture(event.pointerId);
            if (active.size === 2) {
                const rect = this.svg.getBoundingClientRect();
                const points = twoPointers();
                if (!points) return;
                const middle = midpointOf(points);
                pinch = { distance: distanceOf(points), midpoint: { x: middle.x - rect.left, y: middle.y - rect.top } };
            }
        });
        this.svg.addEventListener('pointermove', event => {
            const previous = active.get(event.pointerId);
            if (!previous) return;
            const current = { x: event.clientX, y: event.clientY };
            active.set(event.pointerId, current);
            if (active.size >= 2) {
                this.pane.manual(); this.fitPolicy.pause();
                if (!pinch) return;
                const points = twoPointers();
                if (!points) return;
                const rect = this.svg.getBoundingClientRect();
                const middle = midpointOf(points);
                const distance = distanceOf(points);
                // Zoom around the pinch midpoint, then follow the midpoint as it drifts.
                if (pinch.distance > 0 && distance > 0)
                    this.viewport.zoom(distance / pinch.distance, pinch.midpoint.x, pinch.midpoint.y);
                const next = { x: middle.x - rect.left, y: middle.y - rect.top };
                this.viewport.pan(next.x - pinch.midpoint.x, next.y - pinch.midpoint.y);
                pinch = { distance, midpoint: next };
                this.transform(); this.remember();
                return;
            }
            if (pinch) return;
            const dx = current.x - previous.x, dy = current.y - previous.y;
            if (!dx && !dy) return;
            this.pane.manual(); this.fitPolicy.pause();
            this.viewport.pan(dx, dy);
            this.transform(); this.remember();
        });
        const stop = (event: PointerEvent) => {
            active.delete(event.pointerId);
            // Dropping below two pointers ends the pinch without a jump from the stale anchor.
            if (active.size < 2) pinch = undefined;
        };
        for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
            this.svg.addEventListener(type, stop);
        this.svg.addEventListener('wheel', event => {
            // Trackpads report a pinch as ctrl+wheel; treat both as zoom and never as a page scroll.
            event.preventDefault(); const rect = this.svg.getBoundingClientRect();
            const delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
            const step = event.ctrlKey ? 0.01 : 0.002;
            this.zoom(Math.exp(-delta * step), event.clientX - rect.left, event.clientY - rect.top);
        }, { passive: false });
        this.contentEl.addEventListener('keydown', event => {
            const target = event.target as HTMLElement;
            if (target.closest('input, textarea, select, [contenteditable="true"]')) return;
            if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f') {
                event.preventDefault(); event.stopPropagation(); this.openSearch(); return;
            }
            if (event.key === 'Escape') {
                if (this.toolbar?.searching) this.toolbar.closeSearch();
                else if (this.state.reading.rootNode) this.readBranch(null);
                else if (this.state.focusNode) this.focusBranch(null);
                else { this.state.selectedNode = null; this.draw(); this.remember(); }
                event.preventDefault(); event.stopPropagation(); return;
            }
            if (this.state.reading.rootNode && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
                const id = this.interaction.readingStep(event.key === 'ArrowUp' ? -1 : 1);
                this.draw(); if (id && !this.outlineVisible) this.centerNode(id); this.remember();
                event.preventDefault(); event.stopPropagation(); return;
            }
            if (event.ctrlKey || event.metaKey || event.altKey) return;
            if (event.key === '+' || event.key === '=') this.zoom(1.25);
            else if (event.key === '-') this.zoom(0.8);
            else if (event.key === '0') this.resumeAutoFit();
            else if (event.key.startsWith('Arrow')) {
                this.pane.manual(); this.fitPolicy.pause();
                this.offset.x += event.key === 'ArrowLeft' ? 40 : event.key === 'ArrowRight' ? -40 : 0;
                this.offset.y += event.key === 'ArrowUp' ? 40 : event.key === 'ArrowDown' ? -40 : 0;
                this.transform(); this.remember();
            } else return;
            event.preventDefault();
        });
    }

    openSearch(): void { this.toolbar?.openSearch(); }
    async refresh(): Promise<void> {
        if (this.missingSource) return;
        if (this.writing) { await this.writing.refresh(); return; }
        if (this.docxWriting) {
            const active = this.docxWriting.active;
            if (!await this.docxWriting.close()) return;
            this.docxWriting = undefined; this.editorPane?.empty();
            if (this.file) await this.loadSource(this.file, false);
            if (active) await this.toggleWriting();
            return;
        }
        if (this.file) await this.loadSource(this.file, false);
    }
    get isWriting(): boolean { return !!(this.writing?.active || this.docxWriting?.active); }
    writingCommand(command: 'rename' | 'sibling' | 'child' | 'promote' | 'demote' | 'delete' | 'undo' | 'redo' | 'editor'): void {
        if (this.missingSource) return;
        const docx = this.docxWriting;
        if (docx?.active) {
            const id = docx.selected;
            if (command === 'rename') void docx.rename();
            else if (command === 'sibling') void docx.insert(id, 'after');
            else if (command === 'child') void docx.insert(id, 'child');
            else if (command === 'promote' || command === 'demote') void docx.execute({ type: 'level', id, delta: command === 'promote' ? -1 : 1 });
            else if (command === 'delete') void docx.remove();
            else if (command === 'undo' || command === 'redo') void docx.history(command);
            else if (command === 'editor') { this.editorVisible = true; this.applySplit(); docx.focusBody(); }
            return;
        }
        const writing = this.writing; if (!writing?.active) return;
        if (command === 'rename' || command === 'sibling' || command === 'child') void writing.inline(command);
        else if (command === 'undo' || command === 'redo') void writing.history(command);
        else if (command === 'delete') void writing.remove();
        else if (command === 'editor') { this.editorVisible = true; this.applySplit(); writing.editor.focus(); }
        else void writing.execute({ type: command, nodeId: writing.selected });
    }
    async toggleWriting(): Promise<void> {
        this.pane.interrupt();
        if (this.switchingMode || !this.file || !this.documentHost) return;
        if (this.file.extension === 'pdf') { new Notice('PDF 为只读格式。'); return; }
        if (this.file.extension === 'docx') {
            if (this.docxWriting) {
                if (!await this.docxWriting.flush()) return;
                this.docxWriting.active = !this.docxWriting.active;
                this.contentEl.classList.toggle('is-writing', this.docxWriting.active);
                this.applySplit(); this.draw(); this.remember();
                this.modeButton?.setAttribute('aria-pressed', String(this.docxWriting.active));
                this.viewModeButton?.setAttribute('aria-pressed', String(!this.docxWriting.active));
                return;
            }
            try {
                const data = await this.app.vault.readBinary(this.file);
                this.ensureSplit();
                this.docxWriting = new DocxWritingController(this.app, new DocxEditor(this.app, this.file, data), this.svg, this.editorPane!,
                    (model, selected) => this.publishDocx(model, selected), (x, y) => this.dragPan(x, y));
                await this.docxWriting.select(this.state.selectedNode ?? 'document');
                this.contentEl.addClass('is-writing'); this.applySplit();
                this.modeButton?.setAttribute('aria-pressed', 'true'); this.viewModeButton?.setAttribute('aria-pressed', 'false');
                this.remember();
            } catch (error) { new Notice(error instanceof Error ? error.message : String(error)); }
            return;
        }
        this.switchingMode = true;
        try {
            if (this.writing) {
                if (this.writing.interacting) { new Notice('请先确认或取消当前标题输入。'); return; }
                if (!await this.writing.editor.flush()) return;
                this.writing.active = !this.writing.active;
                this.contentEl.classList.toggle('is-writing', this.writing.active);
                this.applySplit();
                this.modeButton!.setAttribute('aria-pressed', String(this.writing.active));
                this.viewModeButton!.setAttribute('aria-pressed', String(!this.writing.active));
                this.draw();
                this.remember();
                this.app.workspace.requestSaveLayout(); return;
            }
            const source = await this.documentHost.read(this.file.path);
            if (source.text !== this.sourceText) await this.loadSource(this.file, false);
            const previous = this.model;
            this.ensureSplit();
            const map = this.writingLayout!.querySelector<HTMLElement>('.cmm-writing-map')!;
            this.writing = new MindMapWritingController(this.app, this.documentHost, source.text, this.file.path, this.svg, map, this.editorPane!, {
                pan: (x, y) => this.dragPan(x, y),
                publish: (doc, selected, changed) => this.publishWriting(doc, selected, changed),
                remap: (ids, lost) => {
                    const map = (id: string | null) => id ? ids.get(id) ?? null : null;
                    this.refreshIds = ids;
                    this.writingRootId = map(this.writingRootId ?? null);
                    this.state.focusNode = map(this.state.focusNode);
                    this.collapsed = new Set([...this.collapsed].flatMap(id => ids.get(id) ?? []));
                    this.state.branchStyles = Object.fromEntries(Object.entries(this.state.branchStyles)
                        .filter(([id]) => ids.has(id)).map(([id, style]) => [ids.get(id)!, style]));
                    if (lost) this.relocateSection();
                },
                snapshot: () => ({ selectedNode: this.state.selectedNode, collapsed: [...this.collapsed], zoom: this.scale,
                    center: this.viewport.snapshot(this.svg.clientWidth || 800, this.svg.clientHeight || 600).center, focusNode: this.state.focusNode }),
                restore: snapshot => {
                    this.collapsed = new Set(snapshot.collapsed); this.state.focusNode = snapshot.focusNode;
                    this.scale = snapshot.zoom; this.viewport.center(snapshot.center, this.svg.clientWidth || 800, this.svg.clientHeight || 600); this.draw(); this.revealSelection();
                }, focus: id => this.focusBranch(id), reading: () => { void this.toggleWriting(); }, changed: () => this.remember(),
            });
            const mapping = new Map<string, string>([[DOCUMENT_ROOT, DOCUMENT_ROOT]]);
            for (const node of previous?.nodes ?? []) {
                const section = Array.from(this.writing.document.sections.values()).find(s => s.line === node.source.line && s.headingText === node.title);
                if (section) mapping.set(node.id, section.id);
            }
            const remap = (id: string | null) => id ? mapping.get(id) ?? null : null;
            this.collapsed = new Set([...this.collapsed].map(id => mapping.get(id)).filter((id): id is string => !!id));
            this.state.focusNode = remap(this.state.focusNode); this.state.reading = { rootNode: null, currentNode: null };
            this.state.branchStyles = Object.fromEntries(Object.entries(this.state.branchStyles).filter(([id]) => mapping.has(id)).map(([id, style]) => [mapping.get(id)!, style]));
            this.state.selectedNode = remap(this.state.selectedNode) ?? remap(previous?.rootId ?? null) ?? DOCUMENT_ROOT;
            const restoreViewport = restoreWritingView(this.pendingWritingState, this.writing.document, this.state);
            this.pendingWritingState = undefined;
            const selected = this.state.selectedNode ?? DOCUMENT_ROOT;
            this.publishWriting(this.writing.document, selected, true);
            await this.writing.select(selected);
            this.contentEl.addClass('is-writing'); this.applySplit();
            if (restoreViewport) {
                this.scale = restoreViewport.zoom;
                this.viewport.center(restoreViewport.center, this.svg.clientWidth || 800, this.svg.clientHeight || 600); this.transform();
            }
            this.modeButton!.setAttribute('aria-pressed', 'true'); this.viewModeButton!.setAttribute('aria-pressed', 'false');
            this.app.workspace.requestSaveLayout();
            this.remember();
        } catch (error) { new Notice(error instanceof Error ? error.message : String(error)); }
        finally { this.switchingMode = false; }
    }
    private ensureSplit(): void {
        if (this.writingLayout) return;
        if (this.svg && this.result) this.pane.resize(this.svg, this.scene, this.viewport, this.result, this.state.selectedNode, false, this.fitPolicy.enabled, false);
        const layout = this.contentEl.createDiv({ cls: 'cmm-writing-split' }); this.writingLayout = layout;
        const map = layout.createDiv({ cls: 'cmm-writing-map' }); map.append(this.svg); if (this.outline) map.append(this.outline.element); if (this.readability) map.append(this.readability.element);
        const divider = layout.createDiv({ cls: 'cmm-writing-divider', attr: { role: 'separator', tabindex: '0', 'aria-label': '调整脑图与正文宽度', 'aria-orientation': 'vertical' } });
        this.editorPane = layout.createDiv({ cls: 'cmm-writing-editor' });
        bindDivider(divider, layout, stacked => stacked ? this.stackedRatio : this.splitRatio, (stacked, ratio) => {
            if (stacked) this.stackedRatio = ratio;
            else this.splitRatio = ratio;
            this.applySplit();
        }, () => this.remember());
        this.readerPane = layout.createDiv({ cls: 'cmm-organic-reader markdown-rendered', attr: { 'aria-label': 'Section reader' } });
        this.readerPane.onscroll = () => { if (this.readerNode && this.readerPane) this.readerScroll.set(this.readerNode, this.readerPane.scrollTop); };
    }
    private dragPan(x: number, y: number): void {
        this.pane.manual(); this.fitPolicy.pause(); this.viewport.pan(x, y); this.transform();
    }
    private adjustPane(): void {
        this.writingLayout?.querySelector?.('.cmm-writing-divider')?.setAttribute('aria-orientation', this.contentEl.clientWidth <= 720 ? 'horizontal' : 'vertical');
        if (!this.result || this.outlineVisible) return;
        const split = this.isWriting ? this.editorVisible : this.readerVisible;
        if (this.pane.resize(this.svg, this.scene, this.viewport, this.result, this.state.selectedNode, split, this.fitPolicy.enabled, false)) this.transform();
    }
    private applySplit(): void {
        if (this.readerVisible || this.isWriting) this.ensureSplit();
        const ratio = this.splitRatio === .65 && this.contentEl.clientWidth < 1200 ? .62 : this.splitRatio;
        this.writingLayout?.setCssProps({ '--cmm-map-ratio': ratio * 100 + '%', '--cmm-stacked': this.stackedRatio * 100 + '%' });
        this.writingLayout?.classList.toggle('editor-hidden', this.isWriting ? !this.editorVisible : !this.readerVisible);
        if (this.editorPane) this.editorPane.hidden = !this.isWriting;
        if (this.readerPane) this.readerPane.hidden = this.isWriting || !this.readerVisible;
        if (this.readerButton) {
            this.readerButton.hidden = this.isWriting;
            this.readerButton.textContent = t(this.readerVisible ? '隐藏阅读器' : '显示阅读器');
            this.readerButton.setAttribute('aria-pressed', String(this.readerVisible));
        }
        this.adjustPane();
        this.updateReader();
    }
    private updateReader(): void {
        if (!this.readerPane || !this.readerVisible || this.isWriting || !this.model) return;
        const node = this.model.nodes.find(n => n.id === this.state.selectedNode) ?? this.model.nodes.find(n => n.id === this.model!.rootId)!;
        const doc = this.writing?.document ?? this.readerDocument;
        if (!doc && !this.external) return;
        if (this.external) {
            const key = JSON.stringify([this.external.fingerprint, node.id]);
            if (key === this.readerKey) return;
            this.readerKey = key; this.readerPane.empty(); this.readerPane.scrollTop = 0;
            this.readerHeader(node.id);
            this.readerPane.createEl('h2', { text: node.title });
            this.readerPane.createEl('p', { text: node.content || '此章节没有可提取的正文。' });
            if (node.children.length) {
                const list = this.readerPane.createEl('ul');
                for (const id of node.children) {
                    const child = this.model.nodes.find(item => item.id === id); if (!child) continue;
                    const button = list.createEl('li').createEl('button', { text: child.title, cls: 'cmm-reader-child' });
                    button.onclick = () => { void this.selectHeading(id); };
                }
            }
            this.readerPane.scrollTop = this.readerScroll.get(node.id) ?? 0;
            return;
        }
        if (!doc) return;
        const key = JSON.stringify([doc.sourcePath, doc.text, node.id]);
        if (key === this.readerKey) return;
        this.readerKey = key;
        this.readerComponent?.unload();
        const component = this.readerComponent = new Component(); component.load();
        this.readerPane.empty(); this.readerPane.scrollTop = 0;
        this.readerHeader(node.id);
        this.readerPane.createEl('h2', { text: node.title });
        const section = node.headingLevel ? [...doc.sections.values()].find(s => s.line === node.source.line) : undefined;
        const range = section?.body ?? doc.introduction;
        const body = this.readerPane.createDiv();
        // A replaced render owns a detached target; it cannot overwrite the new selection.
        void MarkdownRenderer.render(this.app, doc.text.slice(range.start, range.end), body, doc.sourcePath, component)
            .then(() => { if (this.readerComponent !== component) component.unload(); else if (this.readerPane) this.readerPane.scrollTop = this.readerScroll.get(node.id) ?? 0; })
            .catch(error => { if (this.readerComponent === component) body.textContent = '无法渲染此章节'; console.error(error); });
        if (node.children.length) {
            this.readerPane.createEl('h3', { text: t('本节内容') });
            const list = this.readerPane.createEl('ul');
            for (const id of node.children) {
                const child = this.model.nodes.find(n => n.id === id); if (!child) continue;
                const link = list.createEl('li').createEl('button', { text: child.title, cls: 'cmm-reader-child' });
                link.onclick = () => { void this.selectHeading(id); };
            }
        }
    }
    private readerHeader(id: string): void {
        if (!this.readerPane || !this.model) return;
        this.readerNode = id;
        const lookup = new Map(this.model.nodes.map(node => [node.id, node]));
        const path: string[] = []; let cursor: string | undefined = id;
        while (cursor) { const node = lookup.get(cursor); if (!node) break; path.unshift(node.title); cursor = node.parentId; }
        const header = this.readerPane.createDiv({ cls: 'cmm-reader-navigation' });
        header.createDiv({ text: path.join(' › '), cls: 'cmm-reader-path' });
        const controls = header.createDiv({ cls: 'cmm-reader-controls' });
        const scope = this.state.reading.rootNode ? this.interaction.subtree(this.state.reading.rootNode) : undefined;
        const order = this.model.nodes.filter(node => node.headingLevel > 0 && (!scope || scope.has(node.id)));
        const index = order.findIndex(node => node.id === id);
        const button = (title: string, action: () => void) => { const b = controls.createEl('button', { text: title }); b.onclick = action; return b; };
        button(t('上一节'), () => { const target = order[index - 1]; if (target) void this.selectHeading(target.id); }).disabled = index <= 0;
        controls.createSpan({ text: `${index < 0 ? 0 : index + 1} / ${order.length}` });
        button(t('下一节'), () => { const target = order[index + 1]; if (target) void this.selectHeading(target.id); }).disabled = index >= order.length - 1;
        button(t(this.state.reading.rootNode ? '退出阅读模式' : '按顺序阅读'), () => this.readBranch(this.state.reading.rootNode ? null : id));
        button(t('打开原文'), () => { void this.navigate(id, true); });
        button(t('关闭正文'), () => { this.readerVisible = false; this.applySplit(); this.remember(); });
    }
    private readSection(id: string): void {
        this.state.selectedNode = id; this.readerVisible = true;
        this.applySplit(); void this.selectHeading(id);
    }
    private async selectHeading(id: string, reveal = true): Promise<void> {
        if (this.writing) {
            await this.writing.select(id);
            if (reveal && this.state.selectedNode === id && this.readerVisible && !this.isWriting && this.result && !this.outlineVisible) {
                this.pane.place(this.viewport, this.result, id, this.svg.clientWidth, this.svg.clientHeight, false, false);
                this.transform(); this.remember();
            }
            return;
        }
        if (this.docxWriting?.active) { await this.docxWriting.select(id); return; }
        this.state.selectedNode = id;
        // Keep the DOM under the pointer stable through both clicks of a double click.
        this.scene.querySelectorAll?.('[data-node-id]').forEach(el => el.classList.toggle('is-selected', el.getAttribute('data-node-id') === id));
        if (this.outlineVisible) this.draw();
        else this.updateReader();
        if (reveal && this.readerVisible && this.result && !this.outlineVisible) {
            this.pane.place(this.viewport, this.result, id, this.svg.clientWidth, this.svg.clientHeight, false, false);
            this.transform();
        }
        this.remember();
    }
    private publishDocx(model: MindMapModel, selected: string): void {
        const previous = this.model;
        if (previous) {
            const oldCounts = new Map<string, number>(), newCounts = new Map<string, number>();
            for (const node of previous.nodes) oldCounts.set(node.title, (oldCounts.get(node.title) ?? 0) + 1);
            for (const node of model.nodes) newCounts.set(node.title, (newCounts.get(node.title) ?? 0) + 1);
            const nextByTitle = new Map(model.nodes.map(node => [node.title, node.id]));
            const remap = new Map<string, string>([['document', 'document']]);
            for (const node of previous.nodes) if (oldCounts.get(node.title) === 1 && newCounts.get(node.title) === 1)
                remap.set(node.id, nextByTitle.get(node.title)!);
            const map = (id: string | null) => id ? remap.get(id) ?? null : null;
            this.collapsed = new Set([...this.collapsed].map(id => remap.get(id)).filter((id): id is string => !!id));
            this.state.focusNode = map(this.state.focusNode);
            this.state.reading = { rootNode: map(this.state.reading.rootNode), currentNode: map(this.state.reading.currentNode) };
            this.state.branchStyles = Object.fromEntries(Object.entries(this.state.branchStyles)
                .filter(([id]) => remap.has(id)).map(([id, style]) => [remap.get(id)!, style]));
        }
        this.model = model;
        this.external = { format: 'docx', model, text: '', fingerprint: binaryFingerprint(this.docxWriting!.source.raw) };
        this.state.selectedNode = selected; this.layoutEpoch++; this.readerKey = '';
        this.interaction.update(model); this.draw(selected);
        this.status.textContent = `${this.file?.basename ?? 'DOCX'} · ${t('{count} 个节点', { count: model.nodes.length })} · Organic ${t('编辑')}`;
        this.remember();
    }
    private publishWriting(doc: DocumentStructure, selected: string, structureChanged: boolean): void {
        const anchor = this.result?.nodes.some(n => n.id === selected) ? selected : this.state.selectedNode ?? undefined;
        const topology = (model: MindMapModel | undefined) => JSON.stringify(model?.nodes.map(n => [n.id, n.parentId, n.children]));
        const previousTopology = topology(this.model);
        const refreshIds = this.refreshIds;
        this.refreshIds = undefined;
        const previousRoot = refreshIds?.get(this.model?.rootId ?? '') ?? this.model?.rootId;
        // A promoted sibling needs the virtual document root. Keep it for subsequent edits.
        if (this.writingRootId === undefined) this.writingRootId = doc.roots.length === 1 ? doc.roots[0] ?? null : null;
        if (this.writingRootId && (!doc.sections.has(this.writingRootId) || doc.roots.length !== 1)) this.writingRootId = null;
        const rootId = this.writingRootId;
        this.model = projectDocumentMindMap(doc, this.file ? this.file.basename : doc.sourcePath);
        // Keep the existing View root semantics when first opening Edit.
        if (rootId) {
            this.model.rootId = rootId;
            this.model.nodes = this.model.nodes.filter(n => n.id !== DOCUMENT_ROOT).map(n => ({ ...n,
                depth: n.depth - 1, parentId: n.id === rootId ? undefined : n.parentId }));
        }
        // If the root genuinely changed, the branch assignment describes the old tree.
        if (previousRoot !== undefined && previousRoot !== this.model.rootId) this.state.branchStyles = Object.create(null);
        this.sourceText = doc.text; this.fingerprint = sourceFingerprint(doc.text);
        this.state.selectedNode = selected;
        if (structureChanged) {
            let parent = doc.sections.get(selected)?.parentId;
            while (parent) { this.collapsed.delete(parent); parent = doc.sections.get(parent)?.parentId; }
        }
        const ids = new Set(this.model.nodes.map(node => node.id));
        this.collapsed = new Set([...this.collapsed].filter(id => ids.has(id)));
        if (this.state.focusNode && !ids.has(this.state.focusNode)) this.state.focusNode = null;
        if (this.state.focusNode && this.state.focusNode !== DOCUMENT_ROOT) {
            const focused = doc.sections.get(this.state.focusNode), current = doc.sections.get(selected);
            if (!focused || !current || current.heading.start < focused.subtree.start || current.heading.start >= focused.subtree.end) this.state.focusNode = null;
        }
        if (structureChanged) this.layoutEpoch++;
        const rootChanged = previousRoot !== undefined && previousRoot !== this.model.rootId;
        this.interaction.update(this.model);
        // A re-root is not a local reflow: anchoring one node would translate everything else by
        // the map's own reach, so re-frame once instead.
        if (refreshIds && anchor && refreshIds.get(anchor) === selected) this.draw(selected, false, false, anchor);
        else this.draw(rootChanged ? undefined : structureChanged && previousTopology !== topology(this.model) ? (this.model.nodes.some(n => n.id === anchor) ? anchor : selected) : undefined, structureChanged);
        if (structureChanged) this.revealSelection();
        this.status.textContent = `${t('{count} 个章节', { count: doc.order.length })} · ${t('Enter 同级 / Tab 子章节 / F2 重命名')}${doc.diagnostics.length ? ' · ' + t('当前文档需修复：{message}', { message: doc.diagnostics[0]?.message ?? '' }) : ''}`;
    }
    private async exportMap(format: 'svg' | 'png', themed = false, result = this.result, showFoldMarkers = false): Promise<void> {
        const file = this.file;
        if (!file || !result || this.exporting) return;
        this.exporting = true;
        // Rasterising at 2x on a large map can take seconds; say so and disable the click rather
        // than leaving the toolbar looking unresponsive.
        const previousStatus = this.status?.textContent ?? '';
        if (this.status) this.status.textContent = t(format === 'png' ? '正在导出 PNG…' : '正在导出 SVG…');
        try {
            const doc = this.contentEl.ownerDocument, style = doc.defaultView!.getComputedStyle(this.contentEl);
            const color = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback;
            const service = new OrganicExportService();
            const svg = service.svg(doc, result, {
                showFoldMarkers,
                // Mirror the on-screen paper tokens so an export is not a different-looking map.
                background: color('--cmm-paper', color('--background-primary', '#fffaf4')),
                rootBackground: color('--cmm-paper-raised', color('--background-secondary', '#f7efe4')),
                nodeBackground: color('--cmm-paper-raised', color('--background-secondary', '#f7efe4')),
                foreground: color('--cmm-ink', color('--text-normal', '#45423f')),
                muted: color('--cmm-ink', color('--text-normal', '#45423f')),
                branch: color('--cmm-branch', color('--text-muted', '#8c887d')),
                border: color('--cmm-rule', color('--text-faint', '#c6b9a6')),
                accent: color('--cmm-accent', color('--interactive-accent', '#218b89')),
                highlight: color('--text-highlight-bg', '#ffe39c'), fontFamily: style.fontFamily,
                material: themed ? { kind: (this.contentEl.dataset.cmmMaterial ?? 'paper') as 'none' | 'paper' | 'dots' | 'grid',
                    accent: color('--cmm-accent', '#356f63'), texture: color('--cmm-texture', 'rgba(35, 61, 60, .06)') } : undefined,
                // Per-branch hues are tokens on screen; an export has no stylesheet to resolve them.
                resolve: declaration => {
                    const match = /var\(\s*(--[A-Za-z0-9-]+)\s*(?:,\s*([^)]+))?\)/.exec(declaration);
                    if (!match) return declaration;
                    return style.getPropertyValue(match[1] ?? '').trim() || match[2]?.trim() || '#888888';
                },
            });
            const blob = format === 'svg' ? new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }) : await service.png(doc, svg, result, this.settings().pngScale);
            const parent = file.parent?.path; const base = `${parent && parent !== '/' ? parent + '/' : ''}${file.basename}-mind-map`;
            let path = `${base}.${format}`, suffix = 1;
            while (this.app.vault.getAbstractFileByPath(path)) path = `${base}-${suffix++}.${format}`;
            await this.app.vault.createBinary(path, await blob.arrayBuffer());
            new Notice(t('已导出：{path}', { path }));
        } catch (error) {
            new Notice(t(error instanceof Error && error.message === 'PNG_TOO_LARGE' ? 'PNG 尺寸过大，请降低导出倍率、折叠分支或使用 SVG。' : '导出失败，请查看控制台。'));
            console.error('Organic export failed', error);
        } finally {
            this.exporting = false;
            // Restore the descriptive status line; the Notice already carried the outcome.
            if (this.status) this.status.textContent = previousStatus;
        }
    }
    private relocateSection(): void {
        new Notice(t('无法确认原章节，请搜索并重新选择。'));
        this.openSearch();
    }
    private async searchJump(): Promise<void> {
        if (!this.searchViewport && this.interaction.search.query) this.searchViewport = this.viewport.snapshot(this.svg.clientWidth || 800, this.svg.clientHeight || 600);
        const id = this.interaction.search.current;
        if (id && (this.writing || this.docxWriting?.active)) {
            const current = () => this.interaction.search.current === id && !this.closed;
            if (this.writing) await this.writing.select(id, current);
            else await this.docxWriting!.select(id);
            if (!current()) return;
            if (this.state.selectedNode !== id) {
                // A pending draft or a failed save vetoed the change.
                const previous = this.interaction.search.results.indexOf(this.state.selectedNode ?? '');
                if (previous < 0) {
                    this.interaction.clearSearch();
                    this.toolbar?.setQuery('');
                } else this.interaction.search.index = previous;
                this.draw();
                return;
            }
        } else {
            if (id) this.state.selectedNode = id;
            this.draw(undefined, false, true);
        }
        if (id && !this.outlineVisible) this.centerNode(id);
        this.remember();
    }
    private clearSearch(): void {
        const paused = this.interaction.focusPaused;
        this.interaction.clearSearch();
        const selected = this.state.selectedNode;
        if (selected) {
            const ancestors = this.interaction.ancestors(selected);
            const visible = [...ancestors].reverse().find(id => this.collapsed.has(id));
            if (visible) void this.selectHeading(visible, false);
        }
        this.draw();
        if (paused && this.searchViewport) {
            this.scale = this.searchViewport.zoom;
            this.viewport.center(this.searchViewport.center, this.svg.clientWidth || 800, this.svg.clientHeight || 600); this.transform();
        }
        this.searchViewport = undefined; this.remember(); this.svg.focus();
    }
    private focusBranch(id: string | null): void {
        this.pane.manual(); this.fitPolicy.pause();
        this.interaction.focus(id); this.draw(); this.fit(!!id); this.remember(); this.svg.focus();
    }
    private readBranch(id: string | null): void {
        this.interaction.read(id); this.readerKey = '';
        if (id) { this.state.selectedNode = id; this.readerVisible = true; this.applySplit(); }
        this.draw(); if (id) this.centerNode(id); this.remember(); this.svg.focus();
    }
    private centerNode(id: string): void {
        this.pane.manual(); this.fitPolicy.pause();
        const node = this.result?.nodes.find(n => n.id === id); if (!node) return;
        this.viewport.follow({ x: node.x + node.width / 2, y: node.y + node.height / 2 }, this.svg.clientWidth || 800, this.svg.clientHeight || 600,
            this.contentEl.ownerDocument?.defaultView, this.settings().animation && !this.contentEl.ownerDocument?.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? this.settings().animationDuration : 0,
            offset => {
                this.scene.setAttribute('transform', `translate(${offset.x} ${offset.y}) scale(${this.scale})`);
                this.remember(false);
            });
    }
    private contextMenu(id: string, event: MouseEvent): void {
        if (this.writing?.active) { this.writing.menu(id, event); return; }
        if (this.docxWriting?.active) { this.docxWriting.menu(id, event); return; }
        void this.selectHeading(id);
        const menu = new Menu();
        menu.addItem(item => item.setTitle(t('聚焦当前分支')).onClick(() => this.focusBranch(id)));
        menu.addItem(item => item.setTitle(t('阅读此分支')).onClick(() => this.readBranch(id)));
        menu.addItem(item => item.setTitle(t('打开原文')).onClick(() => { void this.navigate(id, true); }));
        menu.showAtMouseEvent(event);
    }

    async loadSource(file: TFile, reset = true): Promise<void> {
        if (this.modeButton) this.modeButton.hidden = file.extension === 'pdf';
        if (reset) { this.pane.reset(); this.fitPolicy.resume(); }
        if (this.writing && file.path === this.writing.document.sourcePath) { await this.writing.externalChange(); return; }
        if (this.docxWriting && file.path === this.sourcePath && this.docxWriting.active) return;
        if (this.docxWriting) {
            if (!await this.docxWriting.close()) return;
            this.docxWriting = undefined; this.editorPane?.empty();
        }
        if (this.writing) {
            await this.writing.close(); this.writing = undefined;
            this.contentEl.append(this.svg); this.writingLayout?.remove(); this.writingLayout = undefined; this.editorPane = undefined; this.readerPane = undefined; this.readerKey = '';
            this.readerComponent?.unload(); this.readerComponent = undefined;
            this.contentEl.removeClass('is-writing');
        }
        const revision = ++this.revision;
        try {
            if (file.extension === 'docx' || file.extension === 'pdf') {
                const document = await readSourceDocument(this.app, file);
                if (this.closed || revision !== this.revision) return;
                const saved = reset ? this.store?.get(file.path) : undefined;
                const changed = !reset && this.fingerprint !== document.fingerprint;
                this.file = file; this.sourcePath = file.path; this.external = document;
                this.model = document.model; this.sourceText = ''; this.readerDocument = undefined;
                this.fingerprint = document.fingerprint; this.identities = [];
                this.layoutEpoch++; this.readerKey = '';
                if (reset) {
                    this.state.reset(document.model, document.model.nodes.length > 30 ? 'organic-horizontal' : this.settings().defaultLayout, this.settings().defaultDensity);
                    if (saved && saved.fingerprint === document.fingerprint) this.state.restore(saved, document.model);
                } else if (changed) this.state.reset(document.model, this.state.layout, this.state.density);
                this.interaction.update(document.model); this.draw(); this.updateReader();
                if (reset) this.fit();
                this.status.textContent = `${file.basename} · ${t('{count} 个节点', { count: document.model.nodes.length })}${file.extension === 'pdf' ? ' · ' + t('只读') : ''}`;
                if (reset && saved?.writing?.enabled && file.extension === 'docx') await this.toggleWriting();
                return;
            }
            this.external = undefined;
            const markdown = await this.app.vault.read(file);
            if (this.closed || revision !== this.revision) return;
            const fingerprint = sourceFingerprint(markdown);
            const saved = reset ? this.store?.get(file.path) : undefined;
            const previous = reset ? saved?.identities ?? [] : this.identities;
            const mapped = reconcileOrganicModel(buildMindMapModel(markdown, { title: file.basename, file: file.path }),
                previous, fingerprint === (reset ? saved?.fingerprint : this.fingerprint));
            const model = mapped.model;
            const structure = (m: MindMapModel | undefined) => JSON.stringify(m?.nodes.map(n => [n.id, n.title, n.depth, n.parentId, n.children]));
            const layoutChanged = reset || structure(this.model) !== structure(model);
            if (layoutChanged) this.layoutEpoch++;
            this.file = file; this.sourcePath = file.path; this.model = model; this.sourceText = markdown;
            this.fingerprint = fingerprint; this.identities = mapped.identities;
            this.readerDocument = new DocumentStructureParser().parse(markdown, { sourcePath: file.path });
            const restore = saved?.identities ? saved : undefined;
            if (reset) {
                this.state.reset(model, model.nodes.length > 30 ? 'organic-horizontal' : this.settings().defaultLayout, this.settings().defaultDensity);
                if (restore) this.state.restore(restore, model);
                if (saved) { this.readerVisible = saved.readerVisible === true; this.splitRatio = saved.splitRatio ?? saved.writing?.splitRatio ?? .6; }
                this.applySplit();
            }
            else {
                const ids = new Set(model.nodes.map(n => n.id));
                this.collapsed = new Set([...this.collapsed].filter(id => ids.has(id)));
                if (this.state.focusNode && !ids.has(this.state.focusNode)) this.state.focusNode = null;
                if (this.state.selectedNode && !ids.has(this.state.selectedNode)) { this.state.selectedNode = null; this.relocateSection(); }
                if (this.state.reading.rootNode && !ids.has(this.state.reading.rootNode)) this.state.reading = { rootNode: null, currentNode: null };
                else if (this.state.reading.currentNode && !ids.has(this.state.reading.currentNode)) this.state.reading.currentNode = this.state.reading.rootNode;
            }
            this.interaction.update(model);
            if (layoutChanged || this.interaction.search.query || this.outlineVisible) this.draw(reset ? undefined : this.state.selectedNode ?? undefined);
            this.updateReader();
            if (restore) {
                this.fitPolicy.pause();
                this.scale = restore.viewport.zoom;
                this.viewport.center(restore.viewport.center, this.svg.clientWidth || 800, this.svg.clientHeight || 600);
                this.transform();
            } else if (reset) this.fit(model.nodes.length >= 50);
            this.status.textContent = `${file.basename} · ${model.nodes.length} ${t('标题节点')} · ${t('单击选中，双击阅读，拖动空白平移')}`;
            if (!reset) this.remember(false);
            if (reset && saved?.writing && !this.writing) {
                this.splitRatio = saved.writing.splitRatio; this.editorVisible = saved.writing.editorVisible;
                this.pendingWritingState = this.pendingWritingState ?? saved.writing.snapshot;
                await this.toggleWriting();
                if (!(this.requestedWritingMode ?? saved.writing.enabled) && this.isWriting) await this.toggleWriting();
                // Restore once against the final pane dimensions, never on a later mode switch.
                this.scale = saved.viewport.zoom;
                this.viewport.center(saved.viewport.center, this.svg.clientWidth || 800, this.svg.clientHeight || 600); this.transform();
                this.remember(false);
            }
        } catch (error) {
            if (revision !== this.revision || this.closed) return;
            const message = error instanceof Error ? error.message : t('无法读取原笔记，请确认文件仍然存在。');
            this.file = file; this.sourcePath = file.path; this.model = undefined; this.external = undefined;
            this.readerDocument = undefined; this.result = undefined; this.readerKey = '';
            this.scene?.replaceChildren(); this.readerPane?.empty();
            if (this.status) this.status.textContent = message;
            new Notice(message);
            console.error('Organic mind map: source load failed', error);
        }
    }

    private revealSelection(): void {
        if (!this.result || this.outlineVisible || !this.state.selectedNode) return;
        this.viewport.cancel(); this.pane.interrupt();
        this.pane.place(this.viewport, this.result, this.state.selectedNode, this.svg.clientWidth, this.svg.clientHeight, false, false);
        this.transform();
    }
    private async toggleBranch(id: string): Promise<void> {
        const current = this.state.selectedNode;
        if (current && this.interaction.ancestors(current).has(id)) {
            await this.selectHeading(id, false);
            if (this.state.selectedNode !== id) return;
        }
        this.viewport.cancel(); this.pane.interrupt();
        const expanding = this.result?.nodes.find(node => node.id === id)?.collapsed;
        this.interaction.toggle(id);
        this.toolbar?.setQuery(this.interaction.search.query);
        this.draw(id, true);
        if (expanding && this.isWriting && !this.outlineVisible && this.result) {
            this.pane.revealChildren(this.viewport, this.result, id, this.svg.clientWidth, this.svg.clientHeight);
            this.transform();
        }
        this.remember();
        const group = Array.from(this.scene.querySelectorAll<SVGGElement>('[data-node-id]'))
            .find(element => element.getAttribute('data-node-id') === id);
        if (!this.outlineVisible) group?.querySelector<SVGGElement>('[role="button"]')?.focus({ preventScroll: true });
    }
    private draw(anchorId?: string, animate = false, searchOnly = false, previousAnchor = anchorId): void {
        if (!this.model) return;
        const projection = this.interaction.projection();
        if (!projection) return;
        const old = this.result?.nodes.find(node => node.id === previousAnchor);
        const key = JSON.stringify([this.layoutEpoch, this.state.layout, this.state.density, this.state.focusNode, this.interaction.focusPaused, [...projection.collapsed]]);
        const result = this.result && this.layoutKey === key ? this.result : this.engine.layout(projection.model, {
            collapsed: projection.collapsed, measureText: this.measure,
            style: this.state.layout, density: this.state.density, referenceModel: this.model, branchStyles: this.state.branchStyles }, this.result);
        this.layoutKey = key;
        this.state.branchStyles = result.branchStyles ?? {};
        const next = result.nodes.find(node => node.id === anchorId);
        if (old && next) {
            this.offset.x += (old.x - next.x) * this.scale;
            this.offset.y += (old.y - next.y) * this.scale;
        }
        // Palette identity is resolved at paint time so switching colour mode never needs a relayout.
        const painted = this.branchColour() === 'monochrome'
            ? { ...result,
                nodes: result.nodes.map(node => ({ ...node, color: node.depth === 0 ? 'var(--cmm-ink)' : 'var(--cmm-branch)' })),
                branches: result.branches.map(branch => ({ ...branch, color: 'var(--cmm-branch)' })) }
            : result;
        const reuse = searchOnly && result === this.result && !this.outlineVisible;
        this.result = painted;
        if (reuse) {
            // A new match does not change the SVG geometry unless the projection changed.
            const matches = new Set(this.interaction.search.results);
            this.scene.querySelectorAll<SVGGElement>('[data-node-id]').forEach(group => {
                const id = group.getAttribute('data-node-id')!;
                group.classList.toggle('is-match', matches.has(id));
                group.classList.toggle('is-current-match', id === this.interaction.search.current);
                group.classList.toggle('is-selected', id === this.state.selectedNode);
            });
        } else this.renderer.render(this.scene, painted, {
            navigate: (id, event) => {
                if (event?.ctrlKey || event?.metaKey) { void this.navigate(id, true); return; }
                if (event?.type === 'keydown' && !this.isWriting) { this.readSection(id); return; }
                void this.selectHeading(id, false);
            },
            toggle: id => { void this.toggleBranch(id); },
            toggleLabel: collapsed => t(collapsed ? '展开下一级' : '收起分支'),
            contextMenu: (id, event) => this.contextMenu(id, event),
            matches: new Set(this.interaction.search.results), currentMatch: this.interaction.search.current,
            selected: this.state.selectedNode, reading: this.state.reading.currentNode,
            emphasized: this.interaction.emphasized(),
            writingCounts: this.writing?.active ? new Map(this.model.nodes.map(node => {
                const doc = this.writing!.document, range = doc.sections.get(node.id)?.body ?? doc.introduction;
                return [node.id, countWritingWords(doc.text.slice(range.start, range.end))];
            })) : undefined,
            duration: animate && this.settings().animation && !this.contentEl.ownerDocument?.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? this.settings().animationDuration : 0,
            previousTranslation: old && next ? { x: next.x - old.x, y: next.y - old.y } : undefined,
            // The root is a sheet header, so it names the document it belongs to.
            eyebrow: this.file?.basename.toUpperCase(),
        });
        this.outline ??= new OrderedOutline(this.svg.parentElement!);
        this.svg.after(this.outline.element);
        this.outline.element.hidden = !this.outlineVisible;
        this.svg.classList.toggle('cmm-map-hidden', this.outlineVisible);
        if (this.outlineVisible) this.outline.render(projection.model, projection.collapsed, this.state.selectedNode,
            id => { void this.selectHeading(id); },
            id => { void this.toggleBranch(id); }, new Set(this.interaction.search.results));
        this.toolbar?.update(this.interaction.search.index, this.interaction.search.results.length, !!this.state.focusNode, this.state.layout, this.outlineVisible);
        const lookup = new Map(this.model.nodes.map(node => [node.id, node]));
        const needle = this.interaction.search.query.trim().toLocaleLowerCase();
        this.toolbar?.showResults(this.interaction.search.results.map(id => {
            const node = lookup.get(id)!; const path = [node.title]; let parent = node.parentId;
            while (parent) { const ancestor = lookup.get(parent); if (!ancestor) break; path.unshift(ancestor.title); parent = ancestor.parentId; }
            const match = node.content.toLocaleLowerCase().indexOf(needle), start = Math.max(0, match - 32);
            return { id, path: path.join(' › '), snippet: node.content.slice(start, start + 140).replace(/\s+/g, ' ') };
        }));
        this.transform();
        this.updateReader();
        // Consume this reflow without scheduling a second camera move after the anchored paint.
        if (anchorId) this.fitPolicy.changed(this.svg.clientWidth, this.svg.clientHeight, this.layoutKey);
        else this.queueAutoFit();
    }

    private async navigate(id: string, sourceOnly = false): Promise<void> {
        if (!sourceOnly && (this.isWriting || this.readerVisible)) { await this.selectHeading(id); return; }
        const node = this.model?.nodes.find(n => n.id === id), file = this.file;
        if (!node || !file) return;
        if (file.extension === 'docx' || file.extension === 'pdf') {
            this.state.selectedNode = id; this.draw(); this.remember();
            if (sourceOnly) {
                if (file.extension === 'pdf') await this.app.workspace.openLinkText(`${file.path}#page=${node.source.line}`, file.path, 'split');
                else await this.app.workspace.getLeaf('split').openFile(file, { active: true });
            }
            return;
        }
        this.state.selectedNode = id; this.remember();
        this.scene.querySelectorAll?.('[data-node-id]').forEach(el => el.classList.toggle('is-selected', el.getAttribute('data-node-id') === id));
        const revision = this.revision, snapshot = this.sourceText;
        try {
            const current = await this.app.vault.read(file);
            if (this.closed || revision !== this.revision) return;
            if (current !== snapshot) {
                new Notice(t('原笔记已修改，请先刷新导图再跳转。')); return;
            }
            const leaf = this.sourceLeaf && this.app.workspace.getLeavesOfType('markdown').includes(this.sourceLeaf)
                ? this.sourceLeaf : this.app.workspace.getLeaf('split');
            this.sourceLeaf = leaf;
            await leaf.openFile(file, { active: true, eState: { line: node.source.line } });
        } catch { new Notice(t('无法读取原笔记，请确认文件仍然存在。')); }
    }
    private transform(): void {
        this.readability ??= new ReadabilityHint(this.svg.parentElement!, () => {
            if (!this.result) return;
            this.pane.manual(); this.fitPolicy.pause();
            readNode(this.result, this.viewport, this.state.selectedNode, this.svg.clientWidth, this.svg.clientHeight);
            this.transform(); this.remember();
        }, () => { this.outlineVisible = true; this.draw(); this.app.workspace.requestSaveLayout(); });
        this.readability.update(this.result, this.scale, this.outlineVisible || !this.fitPolicy.enabled);

        const win = this.contentEl.ownerDocument?.defaultView;
        if (this.transformFrame !== undefined) win?.cancelAnimationFrame(this.transformFrame);
        this.transformFrame = undefined;
        this.viewport.cancel();
        this.scene.setAttribute('transform', `translate(${this.offset.x} ${this.offset.y}) scale(${this.scale})`);
    }
    private scheduleTransform(): void {
        const win = this.contentEl.ownerDocument?.defaultView;
        if (!win) { this.transform(); return; }
        if (this.transformFrame === undefined) this.transformFrame = win.requestAnimationFrame(() => { this.transformFrame = undefined; this.transform(); });
    }
    private zoom(factor: number, x = this.svg.clientWidth / 2, y = this.svg.clientHeight / 2): void {
        this.pane.manual(); this.fitPolicy.pause();
        this.viewport.zoom(factor, x, y); this.scheduleTransform(); this.remember();
    }
    private resumeAutoFit(): void {
        this.pane.manual(); this.fitPolicy.resume(); this.fit();
        this.fitPolicy.changed(this.svg.clientWidth, this.svg.clientHeight, this.layoutKey);
        this.remember();
    }
    private queueAutoFit(): void {
        const win = this.contentEl.ownerDocument?.defaultView;
        if (!win || this.autoFitFrame !== undefined) return;
        this.autoFitFrame = win.requestAnimationFrame(() => {
            this.autoFitFrame = undefined;
            if (this.closed || !this.result || this.outlineVisible) return;
            const target = this.contentEl.ownerDocument.activeElement;
            const blocked = this.isWriting || !!target?.closest('input, textarea, [contenteditable="true"]');
            if (!this.fitPolicy.changed(this.svg.clientWidth, this.svg.clientHeight, this.layoutKey, blocked)) return;
            if (this.readerVisible) {
                this.pane.place(this.viewport, this.result, this.state.selectedNode, this.svg.clientWidth, this.svg.clientHeight, false, true);
                this.transform();
            } else this.fit(this.result.nodes.length >= 50);
            this.remember(false);
        });
    }
    private fit(readable = false): void {
        if (!this.result) return;
        const { bounds } = this.result;
        const width = this.svg.clientWidth || 800, height = this.svg.clientHeight || 600;
        this.viewport.fit(bounds, width, height);
        // Only initial reading/focus may enforce readable text. Explicit Fit must contain
        // the whole visible map, independently of selection and reader visibility.
        if (readable) {
            const minimum = 12 / Math.min(...this.result.nodes.map(node => node.fontSize));
            if (this.scale < minimum) {
                this.scale = minimum;
                const node = this.result.nodes.find(item => item.id === this.state.selectedNode) ?? this.result.nodes[0]!;
                this.viewport.center({ x: node.x + node.width / 2, y: node.y + node.height / 2 }, width, height);
            }
        }
        this.transform();
    }
    async onClose(): Promise<void> {
        await this.writing?.close(); this.writing = undefined;
        await this.docxWriting?.close(); this.docxWriting = undefined;
        this.readerComponent?.unload(); this.readerComponent = undefined;
        this.closed = true; this.revision++; this.autoRefresh?.close(); this.viewport.cancel(); this.renderer.close?.();
        if (this.transformFrame !== undefined) this.contentEl.ownerDocument?.defaultView?.cancelAnimationFrame(this.transformFrame);
        this.pane.reset(); this.resizeObserver?.disconnect(); this.contentEl.empty();
        if (this.autoFitFrame !== undefined) this.contentEl.ownerDocument?.defaultView?.cancelAnimationFrame(this.autoFitFrame);
        await this.store?.flush();
    }
}

