import { Menu, setIcon } from 'obsidian';
import { t } from '../i18n';
import type { OrganicLayoutStyle } from './OrganicViewState';

export interface OrganicToolbarActions {
    appearance?: () => void;
    search(query: string, scope?: 'title' | 'all'): void; next(delta: number): void; clearSearch(): void;

    outline?(): void; autoFit?(): boolean; toggleAutoFit?(): void;
    selectResult?(id: string): void;
    focus(): void; refresh(): void; fit(): void; zoom(factor: number): void;
    density(): 'comfortable' | 'compact'; setDensity(value: 'comfortable' | 'compact'): void;
    layout(style: OrganicLayoutStyle): void;
    export(format: 'svg' | 'png', themed?: boolean): void;
}
export class OrganicToolbar {
    readonly status: HTMLElement;
    private searchRow: HTMLElement;
    private input: HTMLInputElement;
    private count: HTMLElement;
    private outlineButton?: HTMLButtonElement;
    private focusButton: HTMLButtonElement;
    private currentLayout: OrganicLayoutStyle = 'organic-radial';
    private results: HTMLElement;
    constructor(container: HTMLElement, private actions: OrganicToolbarActions) {
        const bar = container.createDiv({ cls: 'cmm-organic-toolbar' });
        const navigation = bar.createDiv({ cls: 'cmm-organic-toolbar-navigation' });
        const tools = bar.createDiv({ cls: 'cmm-organic-toolbar-tools' });
        // Icon-and-label buttons: a text glyph is not an icon and reads as a placeholder.
        const button = (parent: HTMLElement, label: string, action: () => void, icon?: string) => {
            const b = parent.createEl('button', { attr: { 'aria-label': label, title: label } });
            if (icon) { setIcon(b, icon); b.createSpan({ cls: 'cmm-button-label', text: label }); }
            else b.textContent = label;
            b.addEventListener('click', action); return b;
        };
        const iconButton = (parent: HTMLElement, label: string, action: () => void, icon: string) => {
            const b = parent.createEl('button', { attr: { 'aria-label': label, title: label } });
            setIcon(b, icon); b.addEventListener('click', action); return b;
        };
        button(navigation, t('搜索标题'), () => this.openSearch(), 'search');
        if (actions.outline) {
            this.outlineButton = button(navigation, t('大纲'), actions.outline);
            this.outlineButton.title = t('切换脑图与大纲');
        }
        this.focusButton = button(navigation, t('聚焦当前分支'), actions.focus);
        button(navigation, t('视图'), () => {
            const menu = new Menu();
            for (const [value, label] of [['organic-radial', t('放射布局')], ['organic-horizontal', t('水平布局')]] as const)
                menu.addItem(item => item.setTitle(label).setChecked(this.currentLayout === value).onClick(() => actions.layout(value)));
            menu.addSeparator();
            for (const value of ['comfortable', 'compact'] as const) menu.addItem(item => item.setTitle(t(value === 'compact' ? '密度：紧凑' : '密度：舒适')).setChecked(actions.density() === value).onClick(() => actions.setDensity(value)));
            menu.addSeparator();
            if (actions.outline) menu.addItem(item => item.setTitle(t('脑图 / 大纲')).onClick(() => actions.outline?.()));
            if (actions.toggleAutoFit) menu.addItem(item => item.setTitle(t(actions.autoFit?.() ? '自动适应画布' : '自动适应画布（已暂停）')).setChecked(actions.autoFit?.() === true).onClick(() => actions.toggleAutoFit?.()));
            menu.addItem(item => item.setTitle(t('刷新')).onClick(actions.refresh));
            const rect = navigation.getBoundingClientRect(); menu.showAtPosition({ x: rect.left, y: rect.bottom });
        }, 'sliders-horizontal');
        if (actions.appearance) iconButton(tools, t('导图外观'), actions.appearance, 'palette');
        button(tools, t('导出'), () => {
            actions.export('svg');
        }, 'download');
        button(tools, t('适应窗口'), actions.fit, 'maximize');
        iconButton(tools, t('缩小'), () => actions.zoom(0.8), 'zoom-out');
        iconButton(tools, t('放大'), () => actions.zoom(1.25), 'zoom-in');
        this.status = bar.createSpan({ cls: 'cmm-organic-status', text: t('请选择 Markdown 笔记') });
        this.searchRow = container.createDiv({ cls: 'cmm-organic-search' }); this.searchRow.hidden = true;
        this.input = this.searchRow.createEl('input', { type: 'search', attr: { 'aria-label': t('搜索标题') } });
        const scope = this.searchRow.createEl('select', { attr: { 'aria-label': t('搜索范围') } });
        scope.createEl('option', { value: 'title', text: t('标题') });
        scope.createEl('option', { value: 'all', text: t('全文') });
        const search = () => actions.search(this.input.value, scope.value as 'title' | 'all');
        scope.onchange = search;
        this.input.addEventListener('input', search);
        this.input.addEventListener('keydown', event => {
            if (event.key === 'Enter') { event.preventDefault(); event.stopPropagation(); actions.next(event.shiftKey ? -1 : 1); }
            if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); this.closeSearch(); }
        });
        this.count = this.searchRow.createSpan(); this.count.setAttribute('aria-live', 'polite');
        for (const [icon, delta] of [['chevron-up', -1], ['chevron-down', 1]] as const)
            iconButton(this.searchRow, t(delta < 0 ? '上一项' : '下一项'), () => actions.next(delta), icon);
        iconButton(this.searchRow, t('清除搜索'), () => this.closeSearch(), 'x');
        this.results = container.createDiv({ cls: 'cmm-search-results' }); this.results.hidden = true;
    }
    get searching(): boolean { return !this.searchRow.hidden; }
    setQuery(query: string): void { this.input.value = query; }
    openSearch(): void { this.searchRow.hidden = false; this.input.focus(); this.input.select(); }
    closeSearch(): void { this.input.value = ''; this.searchRow.hidden = true; this.results.hidden = true; this.actions.clearSearch(); }
    showResults(items: { id: string; path: string; snippet: string }[]): void {
        this.results.empty(); this.results.hidden = !this.searching || !items.length;
        for (const item of items.slice(0, 100)) {
            const button = this.results.createEl('button');
            button.createEl('strong', { text: item.path });
            button.createSpan({ text: item.snippet });
            button.onclick = () => this.actions.selectResult?.(item.id);
        }
    }
    update(index: number, total: number, focus: boolean, layout: OrganicLayoutStyle, outline = false): void {
        this.outlineButton?.setAttribute('aria-pressed', String(outline));
        this.currentLayout = layout;
        this.count.textContent = total ? `${index + 1} / ${total}` : this.input.value ? t('没有搜索结果') : '';
        this.focusButton.textContent = t(focus ? '退出聚焦' : '聚焦当前分支');
        this.focusButton.setAttribute('aria-pressed', String(focus));
    }
}
