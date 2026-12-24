const PER_PAGE = 20;
const list = document.getElementById('reviewsContainer');
const sortSelect = document.getElementById('sortBy');
let page = 1;

async function loadReviews() {
    try {
        const { reviews, pagination } = await api(`/reviews?sort=${sortSelect.value}&page=${page}&limit=${PER_PAGE}`);
        if (!reviews.length && page > 1) {
            page -= 1;
            loadReviews();
            return;
        }
        list.innerHTML = reviews.map(review => reviewHTML(review)).join('')
            || `<li>${emptyHTML('No reviews yet', 'Open a book you’ve read and write the first one.',
                '<a class="btn" href="books.html">Browse books</a>')}</li>`;
        document.getElementById('reviewsCount').textContent = plural(pagination.total, 'review');
        document.getElementById('pagination').hidden = pagination.totalPages <= 1;
        document.getElementById('prevPage').disabled = page === 1;
        document.getElementById('nextPage').disabled = page >= pagination.totalPages;
        document.getElementById('pageInfo').textContent = `Page ${page} of ${pagination.totalPages}`;
    } catch (error) {
        showFailure(list, error, loadReviews);
    }
}

async function turnPage(step) {
    page += step;
    await loadReviews();
    document.getElementById('main').scrollIntoView();
}

sortSelect.addEventListener('change', () => { page = 1; loadReviews(); });
document.getElementById('prevPage').addEventListener('click', () => turnPage(-1));
document.getElementById('nextPage').addEventListener('click', () => turnPage(1));
handleReviewDeletes(list, loadReviews);
loadReviews();
