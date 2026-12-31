import { App, Modal } from 'obsidian';
import { t } from '../i18n';
import type { OrganicLayoutResult } from './OrganicLayoutEngine';
import { OrganicMindMapRenderer, svgElement } from './OrganicMindMapRenderer';

export type ExportScope = 'all' | 'branch' | 'visible';
export function openOrganicExport(app: App, appearance: (el: HTMLElement) => void,
    resultFor: (scope: ExportScope) => OrganicLayoutResult | undefined,
    save: (format: 'svg' | 'png', themed: boolean, result: OrganicLayoutResult, showFoldMarkers: boolean) => Promise<void>): void {
    const modal = new Modal(app); modal.setTitle(t('导出导图'));
    modal.contentEl.addClass('cmm-export-dialog', 'cmm-organic-view'); appearance(modal.contentEl);
    const options = modal.contentEl.createDiv({ cls: 'cmm-export-options' });
    const field = (label: string) => { const wrapper = options.createEl('label'); wrapper.createSpan({ text: label }); return wrapper; };
    const format = field(t('格式')).createEl('select', { attr: { 'aria-label': t('格式') } });
    for (const value of ['svg', 'png']) format.createEl('option', { value, text: value.toUpperCase() });
    const scope = field(t('导出范围')).createEl('select', { attr: { 'aria-label': t('导出范围') } });
    for (const [value, text] of [['all', t('整份结构')], ['branch', t('当前分支')], ['visible', t('当前可见')]]) scope.createEl('option', { value, text });
    const theme = field(t('主题纸面')).createEl('input', { type: 'checkbox' });
    const markers = field(t('保留折叠箭头（静态）')).createEl('input', { type: 'checkbox' });
    const summary = modal.contentEl.createEl('p', { attr: { role: 'status' } });
    const preview = modal.contentEl.createDiv({ cls: 'cmm-export-preview' });
    const renderer = new OrganicMindMapRenderer();
    const render = () => {
        preview.empty(); const result = resultFor(scope.value as ExportScope); if (!result) return;
        summary.textContent = t('将导出 {count} 个节点', { count: result.nodes.length });
        const b = result.bounds;
        const svg = svgElement(preview.ownerDocument, 'svg', { viewBox: `${b.x} ${b.y} ${b.width} ${b.height}`, 'aria-label': t('导出预览') });
        const scene = svgElement(preview.ownerDocument, 'g'); svg.append(scene); preview.append(svg);
        preview.inert = true;
        renderer.render(scene, result, { showFoldMarkers: markers.checked, navigate: () => {}, toggle: () => {}, toggleLabel: () => '', duration: 0 });
        preview.classList.toggle('is-themed', theme.checked);
    };
    scope.onchange = render; theme.onchange = render; markers.onchange = render;
    const actions = modal.contentEl.createDiv({ cls: 'cmm-export-actions' });
    actions.createEl('button', { text: t('取消') }).onclick = () => modal.close();
    const confirm = actions.createEl('button', { text: t('导出'), cls: 'mod-cta' });
    confirm.onclick = () => { const result = resultFor(scope.value as ExportScope); if (!result) return; confirm.disabled = true;
        void save(format.value as 'svg' | 'png', theme.checked, result, markers.checked).then(() => modal.close()).finally(() => { confirm.disabled = false; }); };
    modal.onClose = () => renderer.close();
    render(); modal.open();
}
