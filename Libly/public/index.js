const pulled = document.getElementById('pulled');

function showPulled(book) {
    pulled.innerHTML = `
        <a href="${bookHref(book)}" tabindex="-1" aria-hidden="true">${coverHTML(book, { eager: true })}</a>
        <div>
            <h2>${esc(book.title)}</h2>
            <p>${esc(book.authors || 'Unknown author')}</p>
            <p>${book.page_count ? plural(book.page_count, 'page') : ''}</p>
            ${ratingHTML(book)}
            <a class="open-book" href="${bookHref(book)}">Open this book</a>
        </div>`;
}

async function loadShelf() {
    const container = document.getElementById('libraryShelf');
    try {
        const small = matchMedia('(max-width: 640px)').matches;
        const { books, pagination } = await api('/books?limit=200');
        if (!books.length) {
            container.innerHTML = emptyHTML('The shelf is empty', 'Books appear here once a librarian adds them.');
            return;
        }
        showGenres(books);
        const shelf = renderShelf(container, shelve(books), {
            labels: true,
            objects: true,
            maxRows: small ? 4 : 5,
            scale: small ? 0.85 : 1,
            onPick: showPulled
        });

        // Start with a book already out. Prefer one that is on a visible shelf.
        const onShow = [...container.querySelectorAll('.spine')].map(spine => spine.dataset.id);
        const start = onShow[Math.floor(Math.random() * onShow.length)];
        setTimeout(() => { if (!pulled.children.length) shelf.pick(start); }, 350);

        const foot = document.getElementById('shelfFoot');
        foot.innerHTML = onShow.length < pagination.total
            ? `<a href="books.html">See all ${plural(pagination.total, 'book')}</a>`
            : `${plural(pagination.total, 'book')}, shelved by genre. The thicker the spine, the longer the book.`;
    } catch (error) {
        showFailure(container, error, loadShelf);
    }
}

function showGenres(books) {
    const names = new Set(books.map(book => shelfMark(book).name));
    document.getElementById('genres').innerHTML = GENRES.filter(genre => names.has(genre.name)).map((genre, i) => `
        <li><a href="books.html?genre=${encodeURIComponent(genre.name)}" style="--cloth:${genre.cloth};--cloth-ink:${genre.ink}">
            ${jacketArtHTML(genre, i + 3)}<span>${esc(genre.name)}</span>
        </a></li>`).join('');
}

async function loadLatestReviews() {
    const list = document.getElementById('latestReviews');
    try {
        const { reviews } = await api('/reviews?sort=newest&limit=30');
        // Three books rather than three opinions of the same one.
        const latest = reviews.filter((review, i) => reviews.findIndex(other => other.book_id === review.book_id) === i).slice(0, 3);
        list.innerHTML = latest.map(review => reviewHTML(review)).join('')
            || '<li>No one has written a review yet.</li>';
    } catch (error) {
        list.innerHTML = `<li>${esc(error.message)}</li>`;
    }
}

function setUpSlip() {
    const form = document.getElementById('slip');
    form.innerHTML = `
        ${loanLengthHTML('days')}
        <p class="slip-line"><span>Borrow today</span>${stampHTML(new Date(), 'plain')}</p>
        <p class="slip-line"><span>Due back</span><span data-due></span></p>`;
    const update = () => {
        const days = Number(new FormData(form).get('days'));
        form.querySelector('[data-due]').innerHTML = stampHTML(addDays(new Date(), days), 'fresh');
    };
    form.addEventListener('change', update);
    form.addEventListener('submit', event => event.preventDefault());
    update();
}

document.getElementById('heroActions').insertAdjacentHTML('beforeend', session.signedIn
    ? '<a class="btn quiet" href="loans.html">Your loans</a>'
    : '<a class="btn quiet" href="register.html">Join Libly</a>');

document.getElementById('shelfTop').innerHTML = `${objectHTML('cat')}
    <button type="button" class="lamp" tabindex="-1" aria-hidden="true">${objectHTML('lamp')}</button>`;
// The lamp is a second switch for the header's light and dark button.
const lamp = document.querySelector('.lamp');
lamp.addEventListener('click', () => {
    lamp.classList.remove('pulled');
    lamp.getBoundingClientRect(); // lets the pull start again when it's clicked twice
    lamp.classList.add('pulled');
    // The light changes when the cord reaches the end of its travel.
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    setTimeout(() => theme.toggle(lamp.querySelector('.lampshade')), still ? 0 : 130);
});
wakeCat();
handleReviewDeletes(document.getElementById('latestReviews'), loadLatestReviews);
loadShelf();
loadPicks(document.getElementById('picks'));
loadLatestReviews();
setUpSlip();
