const PER_PAGE = 24;
const container = document.getElementById('booksContainer');
const sortSelect = document.getElementById('sortBy');
const genreSelect = document.getElementById('genreFilter');
const viewSwitch = document.getElementById('viewSwitch');

let allBooks = [];
let page = 1;

const year = book => yearOf(book.release_date) ?? 0;
const rating = book => (Number(book.rating_count) ? Number(book.avg_rating) : 0);
const SORTS = {
    title_asc: (a, b) => a.title.localeCompare(b.title),
    title_desc: (a, b) => b.title.localeCompare(a.title),
    release_date_asc: (a, b) => year(a) - year(b),
    release_date_desc: (a, b) => year(b) - year(a),
    popularity_asc: (a, b) => rating(a) - rating(b),
    popularity_desc: (a, b) => rating(b) - rating(a)
};

const currentView = () => viewSwitch.querySelector(':checked').value;

async function loadBooks() {
    try {
        allBooks = (await api('/books?limit=1000')).books;
        const genres = [...new Set(allBooks.flatMap(book => (book.genres ? book.genres.split(', ') : [])))].sort();
        genreSelect.insertAdjacentHTML('beforeend',
            genres.map(name => `<option>${esc(name)}</option>`).join(''));
        readAddress();
        render();
    } catch (error) {
        showFailure(container, error, loadBooks);
    }
}

function readAddress() {
    const params = new URLSearchParams(location.search);
    if (SORTS[params.get('sort')]) sortSelect.value = params.get('sort');
    genreSelect.value = params.get('genre') || '';
    if (genreSelect.selectedIndex === -1) genreSelect.value = '';
    const view = viewSwitch.querySelector(`[value="${CSS.escape(params.get('view') || '')}"]`);
    if (view) view.checked = true;
}

function writeAddress() {
    const params = new URLSearchParams();
    if (genreSelect.value) params.set('genre', genreSelect.value);
    if (sortSelect.value !== 'title_asc') params.set('sort', sortSelect.value);
    if (currentView() !== 'covers') params.set('view', currentView());
    history.replaceState(null, '', `${location.pathname}${params.size ? `?${params}` : ''}`);
}

function render() {
    const genre = genreSelect.value;
    const books = allBooks
        .filter(book => !genre || String(book.genres).split(', ').includes(genre))
        .sort(SORTS[sortSelect.value]);
    const view = currentView();
    const pages = view === 'shelf' ? 1 : Math.max(1, Math.ceil(books.length / PER_PAGE));
    page = Math.min(page, pages);
    const shown = view === 'shelf' ? books : books.slice((page - 1) * PER_PAGE, page * PER_PAGE);

    document.getElementById('booksCount').textContent = plural(books.length, 'book');
    container._shelfResize?.disconnect();
    container.className = view === 'shelf' ? 'shelf on-paper' : '';
    if (!books.length) {
        container.innerHTML = emptyHTML('No books here yet', 'Pick another genre, or show all genres.');
    } else if (view === 'shelf') {
        renderShelf(container, books);
    } else if (view === 'list') {
        container.innerHTML = listHTML(shown);
    } else {
        container.innerHTML = `<ul class="tiles">${shown.map(book => bookTileHTML(book)).join('')}</ul>`;
    }

    document.getElementById('pagination').hidden = pages === 1;
    document.getElementById('prevPage').disabled = page === 1;
    document.getElementById('nextPage').disabled = page === pages;
    document.getElementById('pageInfo').textContent = `Page ${page} of ${pages}`;
}

function listHTML(books) {
    return `
        <table class="table">
            <thead><tr><th>Title</th><th>Author</th><th>Genre</th><th>Year</th><th>Pages</th><th>Rating</th></tr></thead>
            <tbody>${books.map(book => `
                <tr>
                    <td><a href="${bookHref(book)}">${esc(book.title)}</a></td>
                    <td data-label="Author">${esc(book.authors || 'Unknown')}</td>
                    <td data-label="Genre">${esc(book.genres || 'Unsorted')}</td>
                    <td data-label="Year">${yearOf(book.release_date) ?? 'Unknown'}</td>
                    <td data-label="Pages">${book.page_count ?? 'Unknown'}</td>
                    <td data-label="Rating">${Number(book.rating_count) ? Number(book.avg_rating).toFixed(1) : 'Not rated'}</td>
                </tr>`).join('')}
            </tbody>
        </table>`;
}

function change() {
    page = 1;
    writeAddress();
    render();
}

function turnPage(step) {
    page += step;
    render();
    document.getElementById('main').scrollIntoView();
}

sortSelect.addEventListener('change', change);
genreSelect.addEventListener('change', change);
viewSwitch.addEventListener('change', change);
document.getElementById('prevPage').addEventListener('click', () => turnPage(-1));
document.getElementById('nextPage').addEventListener('click', () => turnPage(1));
loadBooks();
