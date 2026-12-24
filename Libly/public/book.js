const bookId = Number(new URLSearchParams(location.search).get('id'));
const head = document.getElementById('bookHead');
const reviewList = document.getElementById('bookReviews');
let book = null;

if (!bookId) location.replace('books.html');
else loadBook();

async function loadBook() {
    try {
        const [details, copies, favorites] = await Promise.all([
            api(`/books/${bookId}`),
            api(`/books/${bookId}/copies`).catch(() => []),
            session.signedIn ? api('/me/favorites').catch(() => []) : []
        ]);
        book = {
            ...details.book,
            authors: details.authors.map(author => author.name).join(', '),
            genres: details.genres.map(genre => genre.name).join(', '),
            favorites_count: details.favorites_count
        };
        renderBook(copies, favorites.some(favorite => favorite.id === bookId));
    } catch (error) {
        if (error.status === 404) {
            head.innerHTML = emptyHTML('We don’t have that book', 'It may have been removed from the catalog.',
                '<a class="btn" href="books.html">Browse books</a>');
        } else {
            showFailure(head, error, loadBook);
        }
    }
}

function renderBook(copies, isFavorite) {
    document.title = `${book.title} - Libly`;
    document.querySelector('.wall').style.cssText = clothStyle(book);
    document.body.classList.add('cloth-page');
    document.body.style.setProperty('--cloth', shelfMark(book).cloth);
    document.getElementById('bookBody').hidden = false;

    const available = copies.filter(copy => copy.is_available);
    const branches = [...new Set(available.map(copy => copy.branch_name))];
    const availability = !copies.length ? 'Libly has no copies to lend.'
        : available.length ? `${available.length} of ${plural(copies.length, 'copy', 'copies')} in, at ${branches.join(' and ')}.`
        : 'Every copy is out on loan right now.';

    const facts = [
        ['Genre', book.genres ? book.genres.split(', ').map(name =>
            `<a href="books.html?genre=${encodeURIComponent(name)}">${esc(name)}</a>`).join(', ') : ''],
        ['First published', yearOf(book.release_date)],
        ['Length', book.page_count ? plural(book.page_count, 'page') : ''],
        ['ISBN', esc(book.isbn_13 || book.isbn_10)],
        ['Favorited by', book.favorites_count ? plural(book.favorites_count, 'member') : '']
    ].filter(([, value]) => value);

    head.innerHTML = `
        ${coverHTML(book, { eager: true })}
        <div class="book-main">
            <h1>${esc(book.title)}</h1>
            ${book.subtitle ? `<p class="subtitle">${esc(book.subtitle)}</p>` : ''}
            <p class="book-author">${esc(book.authors || 'Unknown author')}</p>
            ${ratingHTML(book)}
            <p class="description">${esc(book.description || 'No description yet.')}</p>
            <p class="availability">${esc(availability)}</p>
            <div class="actions">
                <button type="button" class="btn" id="borrowBtn" ${available.length ? '' : 'disabled'}>Borrow</button>
                <button type="button" class="btn quiet" id="favoriteBtn" aria-pressed="${isFavorite}">${isFavorite ? 'Remove from favorites' : 'Add to favorites'}</button>
                <button type="button" class="btn quiet" id="collectBtn">Add to a collection</button>
            </div>
            <dl class="facts">${facts.map(([name, value]) => `<div><dt>${name}</dt><dd>${value}</dd></div>`).join('')}</dl>
        </div>`;

    const whenSignedIn = action => () => { if (requireSignIn()) action(); };
    head.querySelector('#borrowBtn').onclick = whenSignedIn(() => openBorrowDialog(book, loadBook));
    head.querySelector('#collectBtn').onclick = whenSignedIn(() => openCollectionPicker(book));
    head.querySelector('#favoriteBtn').onclick = whenSignedIn(toggleFavorite);

    loadReviews();
    loadMyRating();
}

async function toggleFavorite() {
    try {
        const { favorited } = await api(`/books/${bookId}/favorite`, { method: 'POST' });
        notify(favorited ? 'Added to your favorites.' : 'Removed from your favorites.');
        loadBook();
    } catch (error) {
        notify(error.message, 'error');
    }
}

async function loadReviews() {
    try {
        const { reviews } = await api(`/reviews?book_id=${bookId}&limit=100`);
        reviewList.innerHTML = reviews.map(review => reviewHTML(review, { withBook: false })).join('')
            || '<li>No reviews yet. Yours could be the first.</li>';
    } catch (error) {
        reviewList.innerHTML = `<li>${esc(error.message)}</li>`;
    }
}

async function loadMyRating() {
    const section = document.getElementById('rateSection');
    if (!session.signedIn) {
        const next = encodeURIComponent(`book.html?id=${bookId}`);
        section.innerHTML = `<h2>Read it?</h2><p><a href="login.html?next=${next}">Sign in</a> to rate and review it.</p>`;
        return;
    }
    const mine = await api(`/books/${bookId}/summary`).then(data => data.my_rating).catch(() => null);
    section.innerHTML = `
        <h2>${mine ? 'Your rating' : 'Rate this book'}</h2>
        <form id="ratingForm">
            <fieldset class="star-input">
                <legend class="sr-only">Stars</legend>
                ${[5, 4, 3, 2, 1].map(n => `
                    <input type="radio" name="rating" id="star${n}" value="${n}" required ${mine?.rating === n ? 'checked' : ''}>
                    <label for="star${n}"><span class="sr-only">${plural(n, 'star')}</span><svg viewBox="0 0 20 20"><path d="${STAR_PATH}"/></svg></label>`).join('')}
            </fieldset>
            <label class="field">Review (optional)
                <textarea name="review" rows="5" maxlength="1000" aria-describedby="reviewCount">${esc(mine?.review)}</textarea>
                <small id="reviewCount"></small>
            </label>
            <button type="submit" class="btn">${mine ? 'Update rating' : 'Save rating'}</button>
        </form>`;
    const form = section.querySelector('form');
    const count = () => {
        section.querySelector('#reviewCount').textContent = `${1000 - form.review.value.length} characters left`;
    };
    form.review.addEventListener('input', count);
    count();
    form.addEventListener('submit', event => {
        event.preventDefault();
        submitting(form, async () => {
            await api(`/books/${bookId}/rating`, {
                method: 'POST',
                body: { rating: Number(form.rating.value), review: form.review.value.trim() || null }
            });
            notify(mine ? 'Rating updated.' : 'Rating saved.');
            loadBook();
        });
    });
}

handleReviewDeletes(reviewList, loadBook);
