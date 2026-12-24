const loanList = document.getElementById('loansContainer');
const historyBox = document.getElementById('loanHistory');
let loans = [];

async function loadLoans() {
    try {
        ({ loans } = await api('/me/loans'));
        loanList.innerHTML = loans.map(loanHTML).join('')
            || `<li>${emptyHTML('Nothing out right now', 'Borrow a book and its due date will show here.')}</li>`;
    } catch (error) {
        showFailure(loanList, error, loadLoans);
    }
}

async function loadHistory() {
    try {
        const past = (await api('/me/loans/history')).loans;
        historyBox.innerHTML = past.length ? `
            <table class="table">
                <thead><tr><th>Title</th><th>Borrowed</th><th>Due</th><th>Returned</th><th>Late fee</th></tr></thead>
                <tbody>${past.map(loan => `
                    <tr>
                        <td><a href="${bookHref(loan)}">${esc(loan.title)}</a></td>
                        <td data-label="Borrowed">${formatDate(loan.borrowed_at)}</td>
                        <td data-label="Due">${formatDate(loan.due_at)}</td>
                        <td data-label="Returned">${formatDate(loan.returned_at)}</td>
                        <td data-label="Late fee">${Number(loan.late_fee) ? rupiah(loan.late_fee) : 'None'}</td>
                    </tr>`).join('')}
                </tbody>
            </table>` : '<p>Books you’ve returned will be listed here.</p>';
    } catch (error) {
        showFailure(historyBox, error, loadHistory);
    }
}

function reload() {
    loadLoans();
    loadHistory();
}

/** Find a book by title or author, then hand it to the borrow dialog. */
function openBookFinder() {
    const dialog = openDialog('Borrow a book', `
        <form class="finder">
            <label class="field">Title or author
                <input type="search" name="q" required autofocus>
            </label>
            <button type="submit" class="btn">Search</button>
        </form>
        <ul class="found" aria-live="polite"></ul>`);
    const form = dialog.querySelector('form');
    const found = dialog.querySelector('.found');
    let books = [];
    form.addEventListener('submit', event => {
        event.preventDefault();
        submitting(form, async () => {
            books = await api(`/books/search?q=${encodeURIComponent(form.q.value.trim())}`);
            found.innerHTML = books.map(book => {
                const available = Number(book.available_copies) || 0;
                return `
                    <li><button type="button" data-book="${book.id}" ${available ? '' : 'disabled'}>
                        ${coverHTML(book)}
                        <span><strong>${esc(book.title)}</strong><br>${esc(book.authors)}<br>
                        ${available ? 'Available' : 'All copies are out'}</span>
                    </button></li>`;
            }).join('') || '<li>Nothing matches. Check the spelling, or try the author’s name.</li>';
        });
    });
    found.addEventListener('click', event => {
        const id = event.target.closest('[data-book]')?.dataset.book;
        if (!id) return;
        dialog.close();
        openBorrowDialog(books.find(book => String(book.id) === id), reload);
    });
}

if (requireSignIn()) {
    document.getElementById('borrowBtn').addEventListener('click', openBookFinder);
    handleLoanActions(loanList, () => loans, reload);
    reload();
}
