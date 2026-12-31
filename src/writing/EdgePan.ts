// Re-hit-test a stationary pointer while content moves underneath it.
export class EdgePan {
    private frame?: number;
    private last?: PointerEvent;
    constructor(private svg: SVGSVGElement, private pan: ((x: number, y: number) => void) | undefined,
        private refresh: (event: PointerEvent) => void) {}

    track(event: PointerEvent): void {
        this.last = event;
        const win = this.svg.ownerDocument.defaultView;
        if (!this.pan || !win || this.frame !== undefined) return;
        const tick = () => {
            const pointer = this.last;
            if (!pointer) return;
            const r = this.svg.getBoundingClientRect();
            const delta = (at: number, start: number, end: number) =>
                at < start || at > end ? 0 : Math.max(0, 32 - at + start) - Math.max(0, 32 + at - end);
            const x = delta(pointer.clientX, r.left, r.right), y = delta(pointer.clientY, r.top, r.bottom);
            if (!x && !y) { this.frame = undefined; return; }
            this.pan?.(x / 4, y / 4);
            this.refresh(pointer);
            if (this.last) this.frame = win.requestAnimationFrame(tick);
        };
        this.frame = win.requestAnimationFrame(tick);
    }
    stop(): void {
        if (this.frame !== undefined) this.svg.ownerDocument.defaultView?.cancelAnimationFrame(this.frame);
        this.frame = undefined; this.last = undefined;
    }
}
