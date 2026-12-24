const dueList = document.getElementById('dueNext');
let loans = [];

async function loadDue() {
    try {
        ({ loans } = await api('/me/loans'));
        dueList.innerHTML = loans.slice(0, 2).map(loanHTML).join('')
            || `<li>${emptyHTML('Nothing out right now', 'Pick something from the shelves and borrow it.',
                '<a class="btn" href="books.html">Browse books</a>')}</li>`;
    } catch (error) {
        showFailure(dueList, error, loadDue);
    }
}

async function loadMembers() {
    const list = document.getElementById('usersList');
    try {
        const users = await api('/users');
        document.getElementById('membersTitle').textContent = plural(users.length, 'member');
        const newest = users.slice().reverse();
        const row = user => `<li><span>${esc(user.username)}</span><span>Joined ${
            formatDate(user.created_at, { month: 'short', year: 'numeric' })}</span></li>`;
        list.innerHTML = newest.slice(0, 8).map(row).join('');
        if (newest.length > 8) {
            list.insertAdjacentHTML('afterend', '<button type="button" class="text-btn">Show everyone</button>');
            list.nextElementSibling.onclick = event => {
                list.innerHTML = newest.map(row).join('');
                event.target.remove();
            };
        }
    } catch (error) {
        showFailure(list, error, loadMembers);
    }
}

if (requireSignIn()) {
    document.getElementById('greeting').textContent = `Hello, ${session.username}`;
    handleLoanActions(dueList, () => loans, loadDue);
    loadDue();
    loadMembers();
    loadPicks(document.getElementById('picks'));
}
