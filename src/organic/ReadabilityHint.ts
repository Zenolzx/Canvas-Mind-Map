import { t } from '../i18n';
import type { OrganicLayoutResult } from './OrganicLayoutEngine';
import type { OrganicViewportController } from './OrganicViewportController';

/** Overview stays complete; entering reading is an explicit camera action. */
export class ReadabilityHint {
    readonly element: HTMLElement;
    constructor(parent: HTMLElement, read: () => void, outline: () => void) {
        this.element = parent.createDiv({ cls: 'cmm-readability-hint' });
        this.element.createSpan({ text: t('总览文字较小，可切换阅读') });
        for (const [label, action] of [[t('阅读当前节点'), read], [t('大纲'), outline]] as const) {
            const button = this.element.createEl('button', { text: label });
            button.onclick = action;
            button.addEventListener('pointerdown', event => event.stopPropagation());
        }
        this.element.hidden = true;
    }
    update(result: OrganicLayoutResult | undefined, scale: number, hidden: boolean): void {
        this.element.hidden = hidden || !result || result.nodes.length <= 30 || !result.nodes.some(node => node.fontSize * scale < 12);
    }
}
export function readNode(result: OrganicLayoutResult, viewport: OrganicViewportController, id: string | null, width: number, height: number): void {
    const selected = result.nodes.find(node => node.id === id);
    const node = selected ?? result.nodes.find(node => node.depth > 0) ?? result.nodes[0]!;
    viewport.scale = Math.max(viewport.scale, 14 / Math.min(...result.nodes.map(item => item.fontSize)));
    viewport.center({ x: node.x + node.width / 2, y: node.y + node.height / 2 }, width, height);
}
