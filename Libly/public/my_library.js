const favoritesPanel = document.getElementById('favoritesPanel');
const collectionsList = document.getElementById('collectionsList');
let favorites = [];
let collections = [];

async function loadFavorites() {
    try {
        favorites = await api('/me/favorites');
        favoritesPanel.innerHTML = favorites.length
            ? `<ul class="tiles">${favorites.map(book => bookTileHTML(book, `
                <span class="tile-actions">
                    <button type="button" class="text-btn" data-collect="${book.id}">Add to a collection</button>
                    <button type="button" class="text-btn danger" data-unfavorite="${book.id}">Remove</button>
                </span>`)).join('')}</ul>`
            : emptyHTML('No favorites yet', 'Open a book and add it to your favorites to keep it here.',
                '<a class="btn" href="books.html">Browse books</a>');
    } catch (error) {
        showFailure(favoritesPanel, error, loadFavorites);
    }
}

async function loadCollections() {
    try {
        const list = await api('/me/collections');
        collections = await Promise.all(list.map(async collection => ({
            ...collection,
            books: collection.book_count ? await api(`/me/collections/${collection.id}/books`) : []
        })));
        renderCollections();
    } catch (error) {
        showFailure(collectionsList, error, loadCollections);
    }
}

function renderCollections() {
    if (!collections.length) {
        collectionsList.innerHTML = emptyHTML('No collections yet', 'A collection is a shelf of your own. Name one and start filling it.');
        return;
    }
    collectionsList.innerHTML = collections.map(collection => `
        <section class="collection" data-id="${collection.id}">
            <header>
                <h2>${esc(collection.name)}</h2>
                ${collection.description ? `<p>${esc(collection.description)}</p>` : ''}
                <p>${plural(collection.books.length, 'book')}, ${collection.is_public ? 'public' : 'private'}</p>
                <button type="button" class="text-btn" data-action="open">Manage books</button>
                <button type="button" class="text-btn" data-action="edit">Edit</button>
                <button type="button" class="text-btn danger" data-action="delete">Delete</button>
            </header>
            <div class="shelf on-paper"></div>
        </section>`).join('');
    drawShelves();
}

// A hidden tab has no width, so each shelf is drawn once its tab is showing.
function drawShelves() {
    collections.forEach(collection => {
        const shelf = collectionsList.querySelector(`[data-id="${collection.id}"] .shelf`);
        if (!shelf) return;
        if (collection.books.length) renderShelf(shelf, collection.books, { scale: 0.9 });
        else shelf.innerHTML = '<div class="shelf-row"><div class="spines"></div><div class="board"></div></div>';
    });
}

function openCollectionForm(collection) {
    const dialog = openDialog(collection ? 'Edit collection' : 'Create a collection', `
        <form>
            <label class="field">Name
                <input name="name" required maxlength="255" value="${esc(collection?.name)}">
            </label>
            <label class="field">Description (optional)
                <textarea name="description" rows="3">${esc(collection?.description)}</textarea>
            </label>
            <label class="check"><input type="checkbox" name="is_public" ${collection?.is_public ? 'checked' : ''}> Make it public</label>
            <div class="actions">
                <button type="submit" class="btn">${collection ? 'Save collection' : 'Create collection'}</button>
                <button type="button" class="btn quiet" data-close>Cancel</button>
            </div>
        </form>`);
    const form = dialog.querySelector('form');
    form.addEventListener('submit', event => {
        event.preventDefault();
        submitting(form, async () => {
            await api(collection ? `/me/collections/${collection.id}` : '/me/collections', {
                method: collection ? 'PUT' : 'POST',
                body: {
                    name: form.elements.name.value.trim(),
                    description: form.description.value.trim(),
                    is_public: form.is_public.checked
                }
            });
            dialog.close();
            notify(collection ? 'Collection saved.' : 'Collection created.');
            loadCollections();
        });
    });
}

function openCollection(collection) {
    const dialog = openDialog(collection.name, collection.books.length ? `
        <ul class="found">${collection.books.map(book => `
            <li>
                ${coverHTML(book)}
                <span><a href="${bookHref(book)}"><strong>${esc(book.title)}</strong></a><br>${esc(book.authors)}
                ${book.note ? `<br><em>${esc(book.note)}</em>` : ''}</span>
                <button type="button" class="text-btn danger" data-remove="${book.id}">Remove</button>
            </li>`).join('')}
        </ul>` : '<p>Nothing here yet. Open a book and choose “Add to a collection”.</p>');
    dialog.addEventListener('click', async event => {
        const button = event.target.closest('[data-remove]');
        if (!button) return;
        try {
            await api(`/me/collections/${collection.id}/books/${button.dataset.remove}`, { method: 'DELETE' });
            button.closest('li').remove();
            notify('Removed from the collection.');
            loadCollections();
        } catch (error) {
            notify(error.message, 'error');
        }
    });
}

async function deleteCollection(collection) {
    const sure = await confirmAction({
        title: 'Delete this collection?',
        message: `${collection.name} will be deleted. The books themselves stay in the library.`,
        action: 'Delete collection'
    });
    if (!sure) return;
    try {
        await api(`/me/collections/${collection.id}`, { method: 'DELETE' });
        notify('Collection deleted.');
        loadCollections();
    } catch (error) {
        notify(error.message, 'error');
    }
}

if (requireSignIn()) {
    setUpTabs(document.querySelector('[role="tablist"]'));
    document.getElementById('createCollectionBtn').addEventListener('click', () => openCollectionForm());

    favoritesPanel.addEventListener('click', async event => {
        const { collect, unfavorite } = event.target.dataset;
        if (collect) {
            openCollectionPicker(favorites.find(book => String(book.id) === collect), loadCollections);
        } else if (unfavorite) {
            try {
                await api(`/books/${unfavorite}/favorite`, { method: 'POST' });
                notify('Removed from your favorites.');
                loadFavorites();
            } catch (error) {
                notify(error.message, 'error');
            }
        }
    });

    collectionsList.addEventListener('click', event => {
        const action = event.target.dataset.action;
        if (!action) return;
        const id = event.target.closest('.collection').dataset.id;
        const collection = collections.find(item => String(item.id) === id);
        ({ open: openCollection, edit: openCollectionForm, delete: deleteCollection })[action](collection);
    });

    loadFavorites();
    loadCollections();
}
