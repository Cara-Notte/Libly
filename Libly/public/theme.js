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
    toggle() {
        localStorage.setItem('theme', this.current === 'dark' ? 'light' : 'dark');
        this.apply();
    }
};
theme.apply();
// Follow the device until someone picks, and keep other open tabs in step.
theme.system.addEventListener('change', () => theme.apply());
addEventListener('storage', event => { if (event.key === 'theme') theme.apply(); });
