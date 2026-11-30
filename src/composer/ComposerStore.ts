import { clone, ComposerDraft, newDraft, normalizeDraft } from './ComposerModel';
import { windowTimers } from '../design/timers';

/** Shares the plugin's ordered writer with Organic and settings. Failed drafts stay in memory. */
export class ComposerStore {
    readonly data: Record<string, ComposerDraft> = Object.create(null);
    private unsupported: Record<string, unknown> = Object.create(null);
    preferences: { density?: ComposerDraft['density']; layout: ComposerDraft['layout']; panelWidth: number } = { layout: 'organic-horizontal', panelWidth: .35 };
    get persisted(): Record<string, unknown> { return { ...this.unsupported, ...this.data }; }
    get unreadableCount(): number { return Object.keys(this.unsupported).length; }
    private timer?: ReturnType<typeof setTimeout>;
    private revision = 0;
    private draftRevisions = new Map<string, number>();
    private draftStatuses = new Map<string, string>();
    private listeners = new Set<(status: string) => void>();
    /** Nothing has been written yet, so the store must not claim a save. */
    status = 'Draft not saved yet';
    statusFor(id: string): string { return this.draftStatuses.get(id) ?? (this.data[id] ? 'Draft saved' : 'Draft not saved yet'); }
    exportBackup(): string { return JSON.stringify({ format: 'canvas-mind-map-backup', version: 1, drafts: this.persisted }, null, 2); }
    async importBackup(raw: string): Promise<number> {
        const backup = JSON.parse(raw) as { format?: string; version?: number; drafts?: Record<string, unknown> };
        if (backup.format !== 'canvas-mind-map-backup' || backup.version !== 1 || !backup.drafts || typeof backup.drafts !== 'object' || Array.isArray(backup.drafts))
            throw new Error('Invalid draft backup.');
        const added: string[] = [], retained: string[] = [];
        const previousPreferences = { ...this.preferences };
        try {
            for (const value of Object.values(backup.drafts)) {
                const id = newDraft().draftId;
                try {
                    const draft = normalizeDraft(value); draft.draftId = id; delete draft.createdPath;
                    this.put(draft); added.push(id);
                } catch { this.unsupported[id] = clone(value); retained.push(id); }
            }
            this.revision++; await this.flush(); return added.length;
        } catch (error) {
            for (const id of added) { delete this.data[id]; this.draftStatuses.delete(id); this.draftRevisions.delete(id); }
            for (const id of retained) delete this.unsupported[id];
            this.preferences = previousPreferences;
            throw error;
        }
    }
    private failures = 0;
    /** Resolved lazily so the debounce follows the window the document lives in. */
    private timers: ReturnType<typeof windowTimers>;
    constructor(saved: unknown, private save: () => Promise<void>, preferences?: unknown,
        private onFailure?: (error: unknown) => void, private host?: () => Window | undefined) {
        this.timers = windowTimers(() => this.host?.());
        if (preferences && typeof preferences === 'object') {
            const p = preferences as typeof this.preferences;
            if (['organic-horizontal', 'organic-radial', 'compact-organic'].includes(p.layout)) this.preferences.layout = p.layout;
            this.preferences.density = p.density === 'compact' || p.layout === 'compact-organic' ? 'compact' : 'comfortable';
            if (this.preferences.layout === 'compact-organic') this.preferences.layout = 'organic-radial';
            if (Number.isFinite(p.panelWidth)) this.preferences.panelWidth = Math.max(.2, Math.min(.7, p.panelWidth));
        }
        if (saved && typeof saved === 'object') for (const [id, raw] of Object.entries(saved)) {
            try {
                const draft = normalizeDraft(raw);
                if (draft.draftId !== id) throw new Error('Draft identity mismatch.');
                this.data[id] = draft;
            } catch { this.unsupported[id] = clone(raw); }
        }
    }
    create(folder = ''): ComposerDraft { return { ...newDraft(folder), ...this.preferences }; }
    renameCreatedPath(oldPath: string, newPath: string): void {
        for (const draft of Object.values(this.data)) if (draft.createdPath === oldPath) {
            draft.createdPath = newPath; this.put(draft);
        }
    }
    detachCreatedPath(path: string): void {
        for (const draft of Object.values(this.data)) if (draft.createdPath === path) {
            delete draft.createdPath; this.put(draft);
        }
    }
    subscribe(listener: (status: string) => void): () => void { this.listeners.add(listener); listener(this.status); return () => this.listeners.delete(listener); }
    private report(status: string): void { this.status = status; this.listeners.forEach(listener => listener(status)); }
    /** Pan/zoom persists only the small view snapshot, without cloning bodies or announcing edits. */
    putViewport(id: string, viewport: NonNullable<ComposerDraft['viewport']>): void {
        const draft = this.data[id]; if (!draft) return;
        draft.viewport = { zoom: viewport.zoom, center: { ...viewport.center } }; this.revision++;
        this.timers.clear(this.timer);
        this.timer = this.timers.set(() => { void this.flush().catch(() => {}); }, 500);
    }
    put(draft: ComposerDraft): void {
        this.preferences = { density: draft.density, layout: draft.layout, panelWidth: draft.panelWidth };
        this.data[draft.draftId] = clone(draft); this.revision++;
        this.draftRevisions.set(draft.draftId, this.revision); this.draftStatuses.set(draft.draftId, 'Saving draft…');
        this.report('Saving draft…');
        this.timers.clear(this.timer);
        this.timer = this.timers.set(() => { void this.flush().catch(() => { /* reported once via onFailure */ }); }, 500);
    }
    async flush(): Promise<void> {
        this.timers.clear(this.timer); this.timer = undefined; const revision = this.revision;
        const revisions = new Map(this.draftRevisions);
        try {
            await this.save();
            for (const [id, savedRevision] of revisions) if (this.draftRevisions.get(id) === savedRevision) this.draftStatuses.set(id, 'Draft saved');
            for (const id of Object.keys(this.data)) if (!this.draftRevisions.has(id)) this.draftStatuses.set(id, 'Draft saved');
            if (revision === this.revision) { this.failures = 0; this.report('Draft saved'); }
        } catch (error) {
            // A debounced autosave has no caller to rethrow to, so a failure is reported once
            // through the callback rather than being swallowed.
            this.failures++;
            for (const [id, savedRevision] of revisions) if (this.draftRevisions.get(id) === savedRevision && this.draftStatuses.get(id) !== 'Draft saved')
                this.draftStatuses.set(id, 'Draft not saved — retry or copy recovery data');
            this.report('Draft not saved — retry or copy recovery data');
            if (this.failures === 1) this.onFailure?.(error);
            throw error;
        }
    }
    async remove(id: string): Promise<void> {
        const draft = this.data[id]; delete this.data[id];
        try { await this.flush(); } catch (error) { if (draft) this.data[id] = draft; throw error; }
    }
}
