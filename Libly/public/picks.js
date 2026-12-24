/* Readers' picks: the top rated and the most favorited book. */
async function loadPicks(container) {
    const picks = await Promise.all([
        api('/books/top-rated').then(book => ({ title: 'Highest rated', book })).catch(() => null),
        api('/books/most-favorited').then(book => ({
            title: 'Most favorited',
            book,
            note: `A favorite of ${plural(book.favorites_count, 'member')}`
        })).catch(() => null)
    ]);
    container.innerHTML = picks.filter(Boolean).map(({ title, book, note }) => `
        <article class="pick" style="${clothStyle(book)}">
            <a class="pick-cover" href="${bookHref(book)}" tabindex="-1" aria-hidden="true">${coverHTML(book)}</a>
            <div>
                <h2>${title}</h2>
                <h3><a href="${bookHref(book)}">${esc(book.title)}</a></h3>
                <p>${esc(book.authors)}</p>
                <p>${note || ratingHTML(book)}</p>
            </div>
        </article>`).join('');
}
