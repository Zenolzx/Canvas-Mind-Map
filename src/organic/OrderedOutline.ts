import type { MindMapModel } from '../core/MindMapModel';
import { t } from '../i18n';

/** A second view of the same structure; grouping never edits source headings. */
export class OrderedOutline {
    readonly element: HTMLElement;
    private groups = new Set<number>();
    private selected?: string | null;
    constructor(parent: HTMLElement) {
        this.element = parent.createDiv({ cls: 'cmm-ordered-outline', attr: { 'aria-label': t('大纲') } });
        this.element.hidden = true;
    }
    render(model: MindMapModel, collapsed: ReadonlySet<string>, selected: string | null,
        select: (id: string) => void, toggle: (id: string) => void, matches: ReadonlySet<string> = new Set()): void {
        const scroll = this.element.scrollTop;
        const focused = this.element.ownerDocument.activeElement as HTMLElement | null;
        const focusId = this.element.contains(focused) ? focused?.dataset.outlineId : undefined;
        this.element.empty();
        const lookup = new Map(model.nodes.map(node => [node.id, node]));
        const activeBranches = new Set<string>();
        for (const id of [selected, ...matches]) {
            let cursor = id;
            while (cursor) { activeBranches.add(cursor); cursor = lookup.get(cursor)?.parentId ?? null; }
        }
        const append = (id: string, parent: HTMLElement, depth: number) => {
            const node = lookup.get(id); if (!node) return;
            const row = parent.createDiv({ cls: 'cmm-outline-row' });
            row.setCssProps({ '--cmm-outline-depth': String(depth) });
            if (node.children.length) {
                const fold = row.createEl('button', { text: collapsed.has(id) ? '›' : '⌄', attr: { 'aria-label': t(collapsed.has(id) ? '展开下一级' : '收起分支'), 'aria-expanded': String(!collapsed.has(id)) } });
                fold.onclick = () => toggle(id);
            } else row.createSpan({ cls: 'cmm-outline-spacer' });
            const label = row.createEl('button', { text: node.title, attr: { 'aria-current': String(id === selected), 'data-outline-id': id } });
            label.classList.toggle('is-match', matches.has(id)); label.onclick = () => select(id);
            if (collapsed.has(id)) return;
            if (depth === 0 && node.children.length > 24) {
                for (let start = 0; start < node.children.length; start += 12) {
                    const details = parent.createEl('details'); details.open = this.groups.has(start) || node.children.slice(start, start + 12).some(child => activeBranches.has(child));
                    details.createEl('summary', { text: t('章节 {start}–{end}', { start: start + 1, end: Math.min(start + 12, node.children.length) }) });
                    details.ontoggle = () => { if (details.open) this.groups.add(start); else this.groups.delete(start); };
                    node.children.slice(start, start + 12).forEach(child => append(child, details, depth + 1));
                }
            } else node.children.forEach(child => append(child, parent, depth + 1));
        };
        append(model.rootId, this.element, 0);
        this.element.scrollTop = scroll;
        if (this.selected !== selected) Array.from(this.element.querySelectorAll<HTMLElement>('[data-outline-id]')).find(el => el.dataset.outlineId === selected)?.scrollIntoView({ block: 'nearest' });
        this.selected = selected;
        if (focusId) Array.from(this.element.querySelectorAll<HTMLElement>('[data-outline-id]')).find(el => el.dataset.outlineId === focusId)?.focus({ preventScroll: true });
    }
}
