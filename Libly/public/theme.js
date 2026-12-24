/* Light or dark. Runs before the page is drawn, so the wrong one never flashes. */
const theme = {
    system: matchMedia('(prefers-color-scheme: dark)'),
    get saved() {
        const choice = localStorage.getItem('theme');
        return ['light', 'dark'].includes(choice) ? choice : null;
    },
    get current() { return this.saved || (this.system.matches ? 'dark' : 'light'); },
    apply() {
        document.documentElement.dataset.theme = this.current;
        document.dispatchEvent(new Event('themechange'));
    },
    /**
     * Change over with light that spreads from its source, or draws back into it.
     * `source` is the element that was switched; without one it is the page's top.
     */
    change(source) {
        const root = document.documentElement;
        if (root.dataset.theme === this.current) return;
        if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) {
            this.apply();
            return;
        }
        const box = source?.getBoundingClientRect();
        const x = box ? box.left + box.width / 2 : innerWidth / 2;
        const y = box ? box.top + box.height / 2 : 0;
        root.style.setProperty('--from-x', `${x}px`);
        root.style.setProperty('--from-y', `${y}px`);
        root.style.setProperty('--reach', `${Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))}px`);
        this.changing = document.startViewTransition(() => this.apply());
        this.changing.ready.catch(() => {}); // cut short by a second click, which is fine
        this.changing.finished.finally(() => { this.changing = null; });
    },
    toggle(source) {
        localStorage.setItem('theme', this.current === 'dark' ? 'light' : 'dark');
        this.change(source);
    }
};
theme.apply();
// Follow the device until someone picks, and keep other open tabs in step.
theme.system.addEventListener('change', () => theme.change());
addEventListener('storage', event => { if (event.key === 'theme') theme.change(); });
// Browsers send clicks to the page itself during the change. Finish it and pass them on.
addEventListener('click', event => {
    if (!theme.changing || event.target !== document.documentElement) return;
    const { clientX, clientY } = event;
    theme.changing.finished.finally(() => document.elementFromPoint(clientX, clientY)?.closest('a, button')?.click());
    theme.changing.skipTransition();
});
