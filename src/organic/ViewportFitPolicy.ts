/** User navigation owns the camera until an explicit Fit resumes following. */
export class ViewportFitPolicy {
    enabled = true;
    private last = '';
    pause(): void { this.enabled = false; }
    resume(): void { this.enabled = true; this.last = ''; }
    changed(width: number, height: number, structure: string, blocked = false): boolean {
        if (!this.enabled || blocked || width <= 0 || height <= 0 || !Number.isFinite(width + height)) return false;
        const key = `${Math.round(width)}:${Math.round(height)}:${structure}`;
        if (key === this.last) return false;
        this.last = key; return true;
    }
}
