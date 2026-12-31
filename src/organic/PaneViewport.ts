import type { OrganicLayoutResult } from './OrganicLayoutEngine';
import type { OrganicViewportController } from './OrganicViewportController';

type Camera = { zoom: number; center: { x: number; y: number } };
type Size = { width: number; height: number; left: number; top: number };

/** A resize is independent of the user's persistent auto-fit preference. */
export class PaneViewport {
    private previous?: Size & { split: boolean };
    private restore?: Camera;
    private motion?: Animation;
    interrupt(): void { this.motion?.cancel(); this.motion = undefined; }
    manual(): void { this.interrupt(); this.restore = undefined; }
    reset(): void { this.manual(); this.previous = undefined; }

    resize(svg: SVGSVGElement, scene: SVGGElement, v: OrganicViewportController, result: OrganicLayoutResult,
        selected: string | null | undefined, split: boolean, follow: boolean, composer: boolean): boolean {
        const width = svg.clientWidth, height = svg.clientHeight, old = this.previous;
        if (!width || !height || (old && old.width === width && old.height === height && old.split === split)) return false;
        const box = svg.getBoundingClientRect?.();
        const left = box?.left ?? 0, top = box?.top ?? 0;
        this.previous = { width, height, split, left, top };
        if (!old && !split) return false;
        this.interrupt();
        const start = { ...v.offset, scale: v.scale };
        const camera = v.snapshot(old?.width ?? width, old?.height ?? height);
        if (old && !old.split && split) this.restore = camera;
        if (old?.split && !split && this.restore) {
            v.scale = this.restore.zoom;
            v.center(this.restore.center, width, height);
            this.restore = undefined;
        } else if (split || !follow) {
            if (!follow && old) v.pan(old.left - left, old.top - top);
            this.place(v, result, selected, width, height, composer, follow, split && old?.split !== true);
        } else v.fit(result.bounds, width, height);
        const win = svg.ownerDocument?.defaultView;
        if (old && old.left === left && old.split !== split && scene.animate && win?.matchMedia && !win.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            const transform = (x: number, y: number, scale: number) => 'translate(' + x + 'px,' + y + 'px) scale(' + scale + ')';
            this.motion = scene.animate([{ transform: transform(start.x, start.y, start.scale) },
                { transform: transform(v.offset.x, v.offset.y, v.scale) }], { duration: 180, easing: 'ease-out' });
        }
        return true;
    }

    /** Keep the parent and its newly exposed children together without changing zoom. */
    revealChildren(v: OrganicViewportController, result: OrganicLayoutResult, id: string, width: number, height: number): void {
        if (width <= 24 || height <= 24) return;
        const childIds = new Set(result.branches.filter(b => b.parentId === id).map(b => b.childId));
        const children = result.nodes.filter(n => childIds.has(n.id));
        const parent = result.nodes.find(n => n.id === id);
        if (!parent || !children.length) return;
        // If the whole row cannot fit, prioritize the child closest to the parent.
        const nearest = children.reduce((best, n) =>
            Math.hypot(n.x - parent.x, n.y - parent.y) < Math.hypot(best.x - parent.x, best.y - parent.y) ? n : best);
        const shift = (axis: 'x' | 'y', size: 'width' | 'height', span: number) => {
            const start = (n: typeof parent) => n[axis] * v.scale + v.offset[axis];
            const end = (n: typeof parent) => start(n) + n[size] * v.scale;
            let low = start(parent), high = end(parent);
            for (const node of children) {
                low = Math.min(low, start(node)); high = Math.max(high, end(node));
            }
            if (low >= 0 && high <= span) return 0;
            if (high - low > span) {
                low = Math.min(start(parent), start(nearest)); high = Math.max(end(parent), end(nearest));
                if (high - low > span) { low = start(nearest); high = end(nearest); }
            }
            const margin = Math.max(0, Math.min(12, (span - high + low) / 2));
            if (high - low > span) return span / 2 - (low + high) / 2;
            return Math.max(margin - low, Math.min(0, span - margin - high));
        };
        v.pan(shift('x', 'width', width), shift('y', 'height', height));
    }

    place(v: OrganicViewportController, result: OrganicLayoutResult, selected: string | null | undefined,
        width: number, height: number, composer: boolean, follow: boolean, opening = false): void {
        const node = result.nodes.find(n => n.id === selected) ?? result.nodes[0];
        if (!node || !width || !height) return;
        const top = composer ? 50 : 12, bottom = composer ? 68 : 24;
        const w = Math.max(1, width - 32), h = Math.max(1, height - top - bottom);
        const min = 12 / Math.min(...result.nodes.map(n => n.fontSize));
        if (follow) {
            v.fit(result.bounds, w, h);
            v.pan(16, top);
            if (v.scale >= min) return;
        }
        // When the full map would be illegible, include nearby relatives as space allows.
        const scale = Math.min(Math.max(v.scale, follow || opening ? min : 0), w / node.width, h / node.height);
        v.scale = scale;
        let left = node.x, right = left + node.width, y = node.y, end = y + node.height;
        if (follow) {
            const parent = result.branches.find(b => b.childId === node.id)?.parentId;
            const ids = new Set(result.branches.filter(b => b.parentId === node.id || b.parentId === parent).map(b => b.childId));
            const near = result.nodes.filter(n => n.id === parent || ids.has(n.id));
            const distance = (n: typeof node) => n.id === parent ? -1 : Math.hypot(n.x - node.x, n.y - node.y);
            for (const n of near.sort((a, b) => distance(a) - distance(b))) {
                const l = Math.min(left, n.x), r = Math.max(right, n.x + n.width);
                const t = Math.min(y, n.y), b = Math.max(end, n.y + n.height);
                if ((r - l) * scale > w || (b - t) * scale > h) continue;
                left = l; right = r; y = t; end = b;
            }
            v.center({ x: (left + right) / 2, y: (y + end) / 2 }, w, h);
            v.pan(16, top);
        } else {
            v.offset.x = Math.max(16 - left * scale, Math.min(v.offset.x, width - 16 - right * scale));
            v.offset.y = Math.max(top - y * scale, Math.min(v.offset.y, height - bottom - end * scale));
        }
    }
}

/** Ratios are the fraction devoted to the map in either direction. */
export function bindDivider(divider: HTMLElement, layout: HTMLElement, ratio: (stacked: boolean) => number,
    apply: (stacked: boolean, fraction: number) => void, save: () => void): void {
    const stacked = () => layout.clientWidth <= 720;
    const change = (value: number) => {
        if (!Number.isFinite(value)) return;
        apply(stacked(), Math.max(.3, Math.min(stacked() ? .7 : .8, value)));
    };
    divider.onpointerdown = event => {
        if (event.button !== 0) return;
        divider.setPointerCapture(event.pointerId); event.preventDefault();
    };
    divider.onpointermove = event => {
        if (!divider.hasPointerCapture(event.pointerId)) return;
        const r = layout.getBoundingClientRect();
        change(stacked() ? (event.clientY - r.top + layout.scrollTop) / layout.scrollHeight : (event.clientX - r.left) / r.width);
    };
    divider.onlostpointercapture = save;
    divider.ondblclick = () => { change(stacked() ? .45 : layout.clientWidth >= 1200 ? .65 : .62); save(); };
    divider.onkeydown = event => {
        const keys = stacked() ? ['ArrowUp', 'ArrowDown'] : ['ArrowLeft', 'ArrowRight'];
        const index = keys.indexOf(event.key);
        if (index < 0) return;
        event.preventDefault(); event.stopPropagation();
        change(ratio(stacked()) + (index ? .05 : -.05)); save();
    };
}
