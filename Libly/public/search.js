const form = document.getElementById('searchForm');
const results = document.getElementById('resultsContainer');
const count = document.getElementById('resultsCount');

async function search() {
    const query = form.q.value.trim();
    const attribute = form.attribute.value;
    count.textContent = '';
    if (!query) {
        results.innerHTML = '';
        form.q.focus();
        return;
    }
    const params = new URLSearchParams({ q: query });
    if (attribute) params.set('attribute', attribute);
    history.replaceState(null, '', `?${params}`);
    document.title = `${query} - Libly search`;
    count.textContent = 'Searching…';
    try {
        const books = await api(`/books/search?${params}`);
        count.textContent = books.length ? `${plural(books.length, 'book')} for “${query}”` : '';
        results.innerHTML = books.length
            ? `<ul class="tiles">${books.map(book => bookTileHTML(book)).join('')}</ul>`
            : emptyHTML(`Nothing matches “${query}”`,
                attribute ? 'Search everything instead, or check the spelling.' : 'Check the spelling, or try an author or genre.',
                '<a class="btn quiet" href="books.html">Browse all books</a>');
    } catch (error) {
        count.textContent = '';
        showFailure(results, error, search);
    }
}

const params = new URLSearchParams(location.search);
form.q.value = params.get('q') || '';
form.attribute.value = params.get('attribute') || '';
form.addEventListener('submit', event => { event.preventDefault(); search(); });
search();
