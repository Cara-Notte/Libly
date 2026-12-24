/* Builds the header and footer that every page shares. */
(function () {
    const page = location.pathname.split('/').pop() || 'index.html';
    const link = (href, text) =>
        `<a href="${href}"${href === page ? ' aria-current="page"' : ''}>${text}</a>`;

    const staff = { admin: ['admin.html', 'Admin'], librarian: ['librarian.html', 'Librarian desk'] }[session.role];

    const account = session.signedIn
        ? `<details class="account">
               <summary>${esc(session.username)}</summary>
               <div class="account-menu">
                   ${link('dashboard.html', 'Dashboard')}
                   ${link('my_library.html', 'My library')}
                   ${link('account_settings.html', 'Account settings')}
                   <button type="button" id="signOut">Sign out</button>
               </div>
           </details>`
        : `${link('login.html', 'Sign in')}<a class="btn small" href="register.html">Join Libly</a>`;

    document.getElementById('siteHeader').innerHTML = `
        <a class="skip" href="#main">Skip to content</a>
        <a class="wordmark" href="index.html" aria-label="Libly home">
            <svg class="mark" viewBox="0 0 100 100"><path d="M6 7Q3 7 3 10V90Q3 93 6 93H94Q97 93 97 90V75Q97 72 94 72H34V10Q34 7 31 7Z"/>
                <rect x="38" y="27" width="19" height="43" rx="3" fill="#f9bf3b"/><rect y="-46" width="19" height="46" rx="3" transform="translate(71 71) rotate(-16)" fill="#f04925"/></svg>
            <span>L</span><span>i</span><span>b</span><span>l</span><span>y</span></a>
        <form class="site-search" role="search" action="search.html">
            <input type="search" name="q" aria-label="Search books" placeholder="Title, author or genre" required>
            <button type="submit" aria-label="Search">
                <svg viewBox="0 0 20 20"><circle cx="8.5" cy="8.5" r="5.5"/><path d="M12.7 12.7L18 18"/></svg>
            </button>
        </form>
        <button type="button" class="menu-btn" aria-expanded="false" aria-controls="siteNav">Menu</button>
        <nav id="siteNav" aria-label="Main">
            ${link('books.html', 'Books')}
            ${link('reviews.html', 'Reviews')}
            <span class="nav-loans">${link('loans.html', 'Loans')}</span>
            ${link('about.html', 'About')}
            ${staff ? link(...staff) : ''}
            ${account}
        </nav>
        <button type="button" class="theme-btn">
            <svg viewBox="0 0 20 20">
                <mask id="moonBite"><path d="M-10 -10h40v40h-40z" fill="#fff"/><circle class="bite" cx="14.5" cy="5.5" r="6.5" fill="#000"/></mask>
                <circle class="disc" cx="10" cy="10" r="8" mask="url(#moonBite)"/>
                <path class="rays" d="M10 1v2.2M10 16.8V19M1 10h2.2M16.8 10H19M3.6 3.6l1.6 1.6M14.8 14.8l1.6 1.6M16.4 3.6l-1.6 1.6M5.2 14.8l-1.6 1.6"/>
            </svg>
        </button>`;

    const themeButton = document.querySelector('.theme-btn');
    const nameThemeButton = () => {
        themeButton.setAttribute('aria-label', theme.current === 'dark' ? 'Turn the lights on' : 'Turn the lights off');
    };
    themeButton.addEventListener('click', () => theme.toggle(themeButton));
    document.addEventListener('themechange', nameThemeButton);
    nameThemeButton();

    document.querySelector('.wall').insertAdjacentHTML('beforeend', floorHTML());
    const pageHead = document.querySelector('[data-object]');
    pageHead?.insertAdjacentHTML('beforeend', objectHTML(pageHead.dataset.object));
    wakeCat();

    const footer = document.getElementById('siteFooter');
    if (footer) {
        footer.innerHTML = `
            <p class="footer-brand">Libly</p>
            <nav aria-label="Footer">
                ${link('books.html', 'Books')}
                ${link('reviews.html', 'Reviews')}
                ${link('loans.html', 'Loans')}
                ${link('my_library.html', 'My library')}
                ${link('about.html', 'About')}
            </nav>
            <p>Jakarta, Indonesia<br><a href="mailto:libly.support@gmail.com">libly.support@gmail.com</a></p>`;
    }

    const menuButton = document.querySelector('.menu-btn');
    menuButton.addEventListener('click', () => {
        const open = document.getElementById('siteHeader').classList.toggle('menu-open');
        menuButton.setAttribute('aria-expanded', open);
    });

    const menu = document.querySelector('.account');
    document.addEventListener('click', event => {
        if (menu?.open && !menu.contains(event.target)) menu.open = false;
    });
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && menu?.open) {
            menu.open = false;
            menu.querySelector('summary').focus();
        }
    });

    document.getElementById('signOut')?.addEventListener('click', async () => {
        try {
            await api('/users/logout', { method: 'POST' });
        } catch (error) {
            notify(error.message, 'error');
            return;
        }
        session.clear();
        location.href = 'index.html';
    });

    // Count loans that need attention: overdue, due today, or due tomorrow.
    if (session.signedIn) {
        fetch('/me/loans')
            .then(response => (response.ok ? response.json() : { loans: [] }))
            .then(({ loans }) => {
                const due = loans.filter(loan => daysFromToday(loan.due_at) <= 1).length;
                if (!due) return;
                document.querySelector('.nav-loans').insertAdjacentHTML('beforeend',
                    `<span class="badge" title="${plural(due, 'loan')} due by tomorrow">${due}<span class="sr-only"> due by tomorrow</span></span>`);
            })
            .catch(() => {});
    }
})();
