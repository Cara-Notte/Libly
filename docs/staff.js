/* The admin and librarian pages. Admins also get a Members tab. */
const usersPanel = document.getElementById('usersPanel');
const booksList = document.getElementById('booksList');
const bookFilter = document.getElementById('bookFilter');
const reviewsList = document.getElementById('reviewsList');
const reviewSort = document.getElementById('reviewSortBy');
const ROLES = ['member', 'librarian', 'admin'];
let books = [];

// ---------------------------------------------------------------------------
// Books
// ---------------------------------------------------------------------------
async function loadBooks() {
    try {
        books = (await api('/books?limit=1000')).books;
        renderBooks();
    } catch (error) {
        showFailure(booksList, error, loadBooks);
    }
}

function renderBooks() {
    const words = bookFilter.value.trim().toLowerCase();
    const shown = books.filter(book => `${book.title} ${book.authors}`.toLowerCase().includes(words));
    document.getElementById('booksCount').textContent = plural(shown.length, 'book');
    booksList.innerHTML = shown.length ? `
        <table class="table">
            <thead><tr><th>ID</th><th>Title</th><th>Author</th><th>Genre</th><th><span class="sr-only">Actions</span></th></tr></thead>
            <tbody>${shown.map(book => `
                <tr>
                    <td data-label="ID">${book.id}</td>
                    <td><a href="${bookHref(book)}">${esc(book.title)}</a></td>
                    <td data-label="Author">${esc(book.authors || 'Unknown')}</td>
                    <td data-label="Genre">${esc(book.genres || 'Unsorted')}</td>
                    <td class="row-actions">
                        <button type="button" class="text-btn" data-edit="${book.id}">Edit</button>
                        <button type="button" class="text-btn danger" data-delete="${book.id}">Delete</button>
                    </td>
                </tr>`).join('')}
            </tbody>
        </table>` : emptyHTML('No books match', 'Clear the filter to see the whole catalog.');
}

function dateInputValue(value) {
    const date = new Date(value);
    if (!value || !(date.getFullYear() > 0)) return '';
    const pad = (number, length = 2) => String(number).padStart(length, '0');
    return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

const idList = text => text.split(',').map(part => parseInt(part, 10)).filter(Number.isInteger);

async function openBookForm(id) {
    let details = { book: {}, authors: [], genres: [] };
    if (id) {
        try {
            details = await api(`/books/${id}`);
        } catch (error) {
            notify(error.message, 'error');
            return;
        }
    }
    const { book, authors, genres } = details;
    const field = (label, name, value, attributes = '') => `
        <label class="field">${label}
            <input name="${name}" value="${esc(value)}" ${attributes}>
        </label>`;
    const dialog = openDialog(id ? 'Edit book' : 'Add a book', `
        <form class="book-form">
            ${field('Title', 'title', book.title, 'required maxlength="500"')}
            ${field('Subtitle', 'subtitle', book.subtitle, 'maxlength="500"')}
            <label class="field wide">Description
                <textarea name="description" rows="4">${esc(book.description)}</textarea>
            </label>
            ${field('Author IDs, separated by commas', 'author_ids', authors.map(a => a.id).join(', '))}
            ${field('Genre IDs, separated by commas', 'genre_ids', genres.map(g => g.id).join(', '))}
            ${field('Release date', 'release_date', dateInputValue(book.release_date), 'type="date"')}
            ${field('Pages', 'page_count', book.page_count, 'type="number" min="1"')}
            ${field('Language code', 'language_code', book.language_code, 'maxlength="16" placeholder="en"')}
            ${field('Publisher ID', 'publisher_id', book.publisher_id, 'type="number" min="1"')}
            ${field('ISBN-10', 'isbn_10', book.isbn_10, 'maxlength="10"')}
            ${field('ISBN-13', 'isbn_13', book.isbn_13, 'maxlength="13"')}
            <label class="field wide">Cover image address
                <input name="cover_url" inputmode="url" maxlength="255" value="${esc(book.cover_url)}">
            </label>
            <div class="actions wide">
                <button type="submit" class="btn">${id ? 'Save book' : 'Add book'}</button>
                <button type="button" class="btn quiet" data-close>Cancel</button>
            </div>
        </form>`, 'large');
    const form = dialog.querySelector('form');
    form.addEventListener('submit', event => {
        event.preventDefault();
        submitting(form, async () => {
            const values = Object.fromEntries(new FormData(form));
            const text = name => values[name].trim() || null;
            const number = name => (values[name] ? parseInt(values[name], 10) : null);
            await api(id ? `/books/${id}` : '/books', {
                method: id ? 'PUT' : 'POST',
                body: {
                    title: text('title'),
                    subtitle: text('subtitle'),
                    description: text('description'),
                    isbn_10: text('isbn_10'),
                    isbn_13: text('isbn_13'),
                    language_code: text('language_code'),
                    page_count: number('page_count'),
                    release_date: values.release_date || null,
                    publisher_id: number('publisher_id'),
                    cover_url: text('cover_url'),
                    author_ids: idList(values.author_ids),
                    genre_ids: idList(values.genre_ids)
                }
            });
            dialog.close();
            notify(id ? 'Book saved.' : 'Book added.');
            loadBooks();
        });
    });
}

async function deleteBook(id) {
    const book = books.find(item => String(item.id) === id);
    const sure = await confirmAction({
        title: 'Delete this book?',
        message: `${book.title} will be removed from the catalog, along with its ratings and reviews.`,
        action: 'Delete book'
    });
    if (!sure) return;
    try {
        await api(`/books/${id}`, { method: 'DELETE' });
        notify('Book deleted.');
        loadBooks();
    } catch (error) {
        notify(error.message, 'error');
    }
}

// ---------------------------------------------------------------------------
// Reviews
// ---------------------------------------------------------------------------
async function loadReviews() {
    try {
        const { reviews, pagination } = await api(`/reviews?sort=${reviewSort.value}&limit=1000`);
        document.getElementById('reviewsCount').textContent = plural(pagination.total, 'review');
        reviewsList.innerHTML = reviews.map(review => reviewHTML(review)).join('') || '<li>No reviews yet.</li>';
    } catch (error) {
        showFailure(reviewsList, error, loadReviews);
    }
}

// ---------------------------------------------------------------------------
// Members
// ---------------------------------------------------------------------------
async function loadUsers() {
    try {
        const users = await api('/users');
        usersPanel.innerHTML = `
            <table class="table">
                <thead><tr><th>Member</th><th>Joined</th><th>Account type</th><th>Active</th><th><span class="sr-only">Actions</span></th></tr></thead>
                <tbody>${users.map(user => {
                    const self = user.id === session.userId;
                    return `
                    <tr data-user="${user.id}" data-name="${esc(user.username)}">
                        <td>${esc(user.username)}${self ? ' (you)' : ''}</td>
                        <td data-label="Joined">${formatDate(user.created_at)}</td>
                        <td data-label="Account type"><select aria-label="Account type for ${esc(user.username)}" ${self ? 'disabled' : ''}>
                            ${ROLES.map(role => `<option ${role === user.role ? 'selected' : ''}>${role}</option>`).join('')}
                        </select></td>
                        <td data-label="Active"><input type="checkbox" aria-label="${esc(user.username)} is active" ${user.is_active ? 'checked' : ''} ${self ? 'disabled' : ''}></td>
                        <td class="row-actions">${self ? '' : '<button type="button" class="text-btn danger">Delete</button>'}</td>
                    </tr>`;
                }).join('')}
                </tbody>
            </table>`;
    } catch (error) {
        showFailure(usersPanel, error, loadUsers);
    }
}

async function updateUser(row, body) {
    try {
        await api(`/users/${row.dataset.user}`, { method: 'PUT', body });
        notify(`${row.dataset.name} updated.`);
    } catch (error) {
        notify(error.message, 'error');
        loadUsers();
    }
}

async function deleteUser(row) {
    const sure = await confirmAction({
        title: 'Delete this member?',
        message: `${row.dataset.name}’s account, ratings, reviews and collections will be gone for good.`,
        action: 'Delete member'
    });
    if (!sure) return;
    try {
        await api(`/users/${row.dataset.user}`, { method: 'DELETE' });
        notify('Member deleted.');
        loadUsers();
    } catch (error) {
        notify(error.message, 'error');
    }
}

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------
if (!session.signedIn || !(usersPanel ? ['admin'] : ['admin', 'librarian']).includes(session.role)) {
    location.replace('index.html');
} else {
    setUpTabs(document.querySelector('[role="tablist"]'));
    document.getElementById('addBookBtn').addEventListener('click', () => openBookForm());
    bookFilter.addEventListener('input', renderBooks);
    booksList.addEventListener('click', event => {
        const { edit, delete: remove } = event.target.dataset;
        if (edit) openBookForm(edit);
        if (remove) deleteBook(remove);
    });
    reviewSort.addEventListener('change', loadReviews);
    handleReviewDeletes(reviewsList, loadReviews);
    loadBooks();
    loadReviews();

    if (usersPanel) {
        usersPanel.addEventListener('change', event => {
            const row = event.target.closest('tr');
            updateUser(row, event.target.matches('select')
                ? { role: event.target.value }
                : { is_active: event.target.checked });
        });
        usersPanel.addEventListener('click', event => {
            if (event.target.matches('.danger')) deleteUser(event.target.closest('tr'));
        });
        loadUsers();
    }
}
