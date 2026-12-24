/* The library's server, rewritten to run inside the page.

   It answers the same requests as Libly/server.js, with the same rules and
   messages. Everything is kept in this tab's session storage, so it survives
   moving between pages and is gone once the tab is closed. */
const library = (() => {
    const { HttpError } = check;
    const STORE = 'libly';
    const DAY = 24 * 60 * 60 * 1000;
    const ROLES = ['member', 'librarian', 'admin'];
    const LOAN_DAYS = [7, 14, 21, 30];
    const MAX_LOANS = 10;
    const MAX_LOAN_LENGTH = 60;
    // Browsers can bring back a closed tab with its storage. After this long
    // away from Libly, it starts from the presets again.
    const AWAY_LIMIT = 15 * 1000;

    const loadFile = window.fetch.bind(window);
    const found = (row, message) => row || (() => { throw new HttpError(404, message); })();
    const now = () => new Date().toISOString();

    // -----------------------------------------------------------------------
    // Storage
    // -----------------------------------------------------------------------
    let db = null;

    function restore() {
        try {
            const saved = JSON.parse(sessionStorage.getItem(STORE));
            if (saved && !(Date.now() - saved.leftAt > AWAY_LIMIT)) return saved;
        } catch (_) { /* Start again from the presets. */ }
        // This also forgets who was signed in, before any page reads it.
        sessionStorage.clear();
        return null;
    }

    function save() {
        sessionStorage.setItem(STORE, JSON.stringify(db));
    }

    db = restore();
    if (db) { delete db.leftAt; save(); }
    addEventListener('pagehide', () => {
        if (db) sessionStorage.setItem(STORE, JSON.stringify({ ...db, leftAt: Date.now() }));
    });
    addEventListener('pageshow', event => { if (event.persisted && db) save(); });

    let loading = null;
    function ready() {
        if (db) return Promise.resolve();
        loading ||= loadFile('library.json')
            .then(response => (response.ok ? response.json() : Promise.reject(new Error('library.json is missing'))))
            .then(books => { db = fill(books); save(); })
            .finally(() => { loading = null; });
        return loading;
    }

    /** Build the starting library from the catalog and the presets. */
    function fill({ authors, genres, publishers, branches, copies, books }) {
        const daysAgo = (days, hour = 10) => {
            const date = new Date(Date.now() - days * DAY);
            date.setHours(hour, 0, 0, 0);
            // Something from today can't have happened later today.
            return new Date(days >= 0 ? Math.min(date, Date.now()) : date).toISOString();
        };
        const users = PRESETS.users.map(([id, username, role, joined]) => ({
            id, username, role, email: null, is_active: true, created_at: daysAgo(joined),
            password: PRESETS.signIns[username] ? { open: PRESETS.signIns[username] } : null
        }));
        const idOf = Object.fromEntries(users.map(user => [user.username, user.id]));
        const state = {
            nextId: 1000, signedInAs: null, authors, genres, publishers, branches, users,
            copies: copies.map(copy => ({ ...copy, is_available: true })),
            books: books.map(book => ({ ...book, created_at: `${book.created_at}T00:00:00` })),
            loans: [], favorites: [], collections: [], ratings: []
        };
        const copyOf = book => state.copies.find(copy => copy.book_id === book && copy.is_available);

        PRESETS.returned.forEach(([name, book, borrowed, days, kept]) => {
            const [due, back] = [daysAgo(borrowed - days), daysAgo(borrowed - kept)];
            state.loans.push({
                id: state.nextId++, user_id: idOf[name], copy_id: copyOf(book).id, borrowed_at: daysAgo(borrowed),
                due_at: due, returned_at: back, status: 'returned', late_fee: lateFee(due, new Date(back))
            });
        });
        PRESETS.loans.forEach(([name, book, borrowed, dueIn]) => {
            const copy = copyOf(book);
            copy.is_available = false;
            state.loans.push({
                id: state.nextId++, user_id: idOf[name], copy_id: copy.id, borrowed_at: daysAgo(borrowed),
                due_at: daysAgo(-dueIn), returned_at: null, status: 'active', late_fee: 0
            });
        });
        Object.entries(PRESETS.favorites).forEach(([name, list]) => list.forEach((book, i) => {
            state.favorites.push({ user_id: idOf[name], book_id: book, created_at: daysAgo((list.length - i) * 6) });
        }));
        PRESETS.collections.forEach(({ owner, name, description, isPublic, books: items }, i) => {
            state.collections.push({
                id: state.nextId++, user_id: idOf[owner], name, description, is_public: isPublic, created_at: daysAgo(30 + i),
                items: items.map(([book, note = null], place) => ({ book_id: book, note, added_at: daysAgo(30 - place) }))
            });
        });
        PRESETS.ratings.forEach(([name, book, rating, days, review]) => {
            state.ratings.push({
                id: state.nextId++, user_id: idOf[name], book_id: book, rating, review,
                created_at: daysAgo(days), updated_at: daysAgo(days)
            });
        });
        return state;
    }

    // -----------------------------------------------------------------------
    // Helpers
    // -----------------------------------------------------------------------
    /** Late fee in rupiah: 2,000 for the first day and 1,000 for each day after. */
    function lateFee(dueAt, at = new Date()) {
        const daysLate = Math.floor((at - new Date(dueAt)) / DAY);
        return daysLate > 0 ? 2000 + (daysLate - 1) * 1000 : 0;
    }

    const byId = (list, id) => list.find(item => item.id === id);
    const namesOf = (list, ids) => ids.map(id => byId(list, id)?.name).filter(Boolean);
    const authorsOf = book => [...new Set(namesOf(db.authors, book.author_ids))].join(', ');
    const genresOf = book => [...new Set(namesOf(db.genres, book.genre_ids))].sort().join(', ');
    const isOut = loan => loan.status === 'active' || loan.status === 'late';

    /** A book as the pages expect it: its own details, names and rating. */
    function bookRow(book, extra = {}) {
        const { author_ids: authors, genre_ids: genres, ...details } = book;
        const stars = db.ratings.filter(rating => rating.book_id === book.id).map(rating => rating.rating);
        return {
            subtitle: null, description: null, isbn_10: null, isbn_13: null, language_code: null,
            page_count: null, publisher_id: null, cover_url: null,
            ...details,
            // Midnight here rather than in London, so no date slips by a day.
            release_date: book.release_date ? `${book.release_date}T00:00:00` : null,
            authors: authorsOf(book),
            genres: genresOf(book),
            avg_rating: stars.length ? stars.reduce((sum, star) => sum + star, 0) / stars.length : 0,
            rating_count: stars.length,
            ...extra
        };
    }
    const favoritesOf = book => db.favorites.filter(favorite => favorite.book_id === book.id).length;
    const theBook = id => found(byId(db.books, id), 'We don’t have that book.');

    const compare = (a, b) => (typeof a === 'string' ? a.localeCompare(b) : a - b);
    /** Sort by several keys. A key that starts with "-" goes from high to low. */
    const sortBy = (rows, ...keys) => [...rows].sort((a, b) => {
        for (const key of keys) {
            const down = key[0] === '-';
            const name = down ? key.slice(1) : key;
            const order = compare(a[name] ?? '', b[name] ?? '');
            if (order) return down ? -order : order;
        }
        return 0;
    });
    const pick = (orders, sort, fallback) => (Object.hasOwn(orders, sort) ? orders[sort] : orders[fallback]);

    const page = (rows, { page: number, limit, offset }) => ({
        rows: rows.slice(offset, offset + limit),
        pagination: { page: number, limit, total: rows.length, totalPages: Math.ceil(rows.length / limit) }
    });

    // Passwords people type are only kept scrambled, even here.
    async function scramble(password, salt = crypto.randomUUID()) {
        const text = new TextEncoder();
        const key = await crypto.subtle.importKey('raw', text.encode(password), 'PBKDF2', false, ['deriveBits']);
        const bits = await crypto.subtle.deriveBits(
            { name: 'PBKDF2', hash: 'SHA-256', salt: text.encode(salt), iterations: 100000 }, key, 256
        );
        return { salt, hash: Array.from(new Uint8Array(bits), byte => byte.toString(16).padStart(2, '0')).join('') };
    }
    async function passwordMatches(password, saved) {
        if (!saved) return false;
        if (saved.open) return password === saved.open;
        return (await scramble(password, saved.salt)).hash === saved.hash;
    }

    function checkNameIsFree(username, except) {
        const taken = db.users.some(user => user.id !== except && user.username.toLowerCase() === username.toLowerCase());
        if (taken) throw new HttpError(409, 'That username is taken.');
    }

    /** Refuse to remove an account that still has books out, or the only admin. */
    function checkCanRemove(user, messages) {
        const admins = db.users.filter(item => item.role === 'admin' && item.is_active);
        if (admins.length === 1 && admins[0] === user) throw new HttpError(409, messages.onlyAdmin);
        if (db.loans.some(loan => loan.user_id === user.id && isOut(loan))) throw new HttpError(409, messages.booksOut);
    }

    function removeUser(user) {
        const others = row => row.user_id !== user.id;
        db.users = db.users.filter(item => item !== user);
        ['ratings', 'favorites', 'loans', 'collections'].forEach(table => { db[table] = db[table].filter(others); });
    }

    // -----------------------------------------------------------------------
    // Requests
    // -----------------------------------------------------------------------
    const routes = [];
    /** `access` is null for everyone, or the account types that may ask. */
    function on(method, path, access, answer) {
        const names = [];
        const pattern = path.replace(/:(\w+)/g, (_, name) => { names.push(name); return '([^/]+)'; });
        routes.push({ method, pattern: new RegExp(`^${pattern}$`), names, access, answer });
    }
    const EVERYONE = null;
    const MEMBERS = ROLES;
    const STAFF = ['librarian', 'admin'];
    const ADMINS = ['admin'];

    // Accounts --------------------------------------------------------------
    on('POST', '/users', EVERYONE, async ({ body }) => {
        const username = check.username(body.username);
        const password = check.newPassword(body.password, username);
        const email = check.email(body.email);
        checkNameIsFree(username);
        const saved = await scramble(password);
        const id = db.nextId++;
        db.users.push({ id, username, email, role: 'member', is_active: true, created_at: now(), password: saved });
        return { id };
    });

    on('POST', '/users/login', EVERYONE, async ({ body }) => {
        const username = check.text(body.username, 'Username', { max: 100, required: true }).normalize('NFKC');
        const password = check.givenPassword(body.password, 'Password');
        const user = db.users.find(item => item.username.toLowerCase() === username.toLowerCase());
        if (!await passwordMatches(password, user?.password) || !user.is_active) {
            throw new HttpError(400, 'That username and password don’t match.');
        }
        db.signedInAs = user.id;
        return { user: { id: user.id, username: user.username, role: user.role } };
    });

    on('POST', '/users/logout', EVERYONE, () => {
        db.signedInAs = null;
        return { ok: true };
    });

    on('GET', '/users', MEMBERS, ({ user }) => db.users
        .filter(item => user.role === 'admin' || item.is_active)
        .map(({ id, username, created_at: joined, role, is_active: active }) => (
            { id, username, created_at: joined, ...(user.role === 'admin' && { role, is_active: active }) }
        )));

    on('PUT', '/users/:id', ADMINS, ({ user, body, params }) => {
        const userId = check.id(params.id);
        if (userId === user.id) throw new HttpError(400, 'You can’t change your own account type or access.');
        const changes = {};
        if (body.role !== undefined) {
            if (!ROLES.includes(body.role)) throw new HttpError(400, 'That account type doesn’t exist.');
            changes.role = body.role;
        }
        if (body.is_active !== undefined) changes.is_active = check.boolean(body.is_active, 'Active');
        if (!Object.keys(changes).length) throw new HttpError(400, 'There is nothing to change.');
        Object.assign(found(byId(db.users, userId), 'That member doesn’t exist.'), changes);
        return { ok: true };
    });

    on('DELETE', '/users/:id', ADMINS, ({ user, params }) => {
        const userId = check.id(params.id);
        if (userId === user.id) throw new HttpError(400, 'Delete your own account from Account settings.');
        const member = found(byId(db.users, userId), 'That member doesn’t exist.');
        checkCanRemove(member, { onlyAdmin: 'This is the only admin.', booksOut: 'This member still has books out.' });
        removeUser(member);
        return { ok: true };
    });

    on('GET', '/me/profile', MEMBERS, ({ user: { id, username, email, role, created_at: joined } }) => (
        { id, username, email, role, created_at: joined }
    ));

    on('PUT', '/me/profile', MEMBERS, ({ user, body }) => {
        const changes = {};
        if (body.username !== undefined && body.username !== user.username) {
            changes.username = check.username(body.username);
            checkNameIsFree(changes.username, user.id);
        }
        if (body.email !== undefined) {
            changes.email = check.email(body.email);
            if (changes.email && db.users.some(item => item !== user && item.email === changes.email)) {
                throw new HttpError(409, 'That email address can’t be used.');
            }
        }
        Object.assign(user, changes);
        return { ok: true, username: user.username };
    });

    on('PUT', '/me/password', MEMBERS, async ({ user, body }) => {
        const current = check.givenPassword(body.currentPassword, 'Current password');
        if (!await passwordMatches(current, user.password)) throw new HttpError(400, 'Your current password isn’t right.');
        user.password = await scramble(check.newPassword(body.newPassword, user.username));
        return { ok: true };
    });

    on('DELETE', '/me/account', MEMBERS, async ({ user, body }) => {
        const password = check.givenPassword(body.password, 'Password');
        if (!await passwordMatches(password, user.password)) throw new HttpError(400, 'That password isn’t right.');
        checkCanRemove(user, {
            onlyAdmin: 'You’re the only admin. Make someone else an admin first.',
            booksOut: 'Return your books before you delete your account.'
        });
        removeUser(user);
        db.signedInAs = null;
        return { ok: true };
    });

    // Books -----------------------------------------------------------------
    const BOOK_ORDER = {
        title_asc: ['title'], title_desc: ['-title'],
        release_date_asc: ['release_date'], release_date_desc: ['-release_date'],
        popularity_asc: ['avg_rating'], popularity_desc: ['-avg_rating']
    };

    on('GET', '/books', EVERYONE, ({ query }) => {
        const books = sortBy(db.books.map(book => bookRow(book)), ...pick(BOOK_ORDER, query.sort, 'title_asc'), 'id');
        const { rows, pagination } = page(books, check.paging(query, 50));
        return { books: rows, pagination };
    });

    // Words too common to search for, as in the database's own search.
    const COMMON_WORDS = new Set(`about are com for from how that the this was what when where who will with und www`.split(' '));
    const wordsIn = text => (text.toLowerCase().match(/[\p{L}\p{M}\p{N}_]+/gu) || []);

    on('GET', '/books/search', EVERYONE, ({ query }) => {
        const words = check.queryText(query.q).toLowerCase();
        const attribute = check.queryText(query.attribute).toLowerCase();
        const wanted = wordsIn(words).filter(word => word.length > 2 && !COMMON_WORDS.has(word));
        const hasWord = text => { const own = new Set(wordsIn(text)); return wanted.some(word => own.has(word)); };
        const matches = {
            title: book => hasWord([book.title, book.subtitle, book.description].filter(Boolean).join(' '))
                || book.title.toLowerCase().includes(words),
            author: book => namesOf(db.authors, book.author_ids).some(name => hasWord(name) || name.toLowerCase().includes(words)),
            genre: book => namesOf(db.genres, book.genre_ids).some(name => hasWord(name) || name.toLowerCase().includes(words))
        };
        const tests = Object.hasOwn(matches, attribute) ? [matches[attribute]] : Object.values(matches);
        const books = db.books.filter(book => !words || tests.some(test => test(book))).map(book => {
            const copies = db.copies.filter(copy => copy.book_id === book.id);
            return bookRow(book, {
                favorites_count: favoritesOf(book),
                total_copies: copies.length,
                available_copies: copies.filter(copy => copy.is_available).length
            });
        });
        return sortBy(books, ...(words ? ['-avg_rating', 'title'] : ['-created_at'])).slice(0, 100);
    });

    /** The one book that comes first in this order, for the picks on the homepage. */
    const pickOne = (needed, emptyMessage, ...order) => () => {
        const books = db.books.map(book => bookRow(book, { favorites_count: favoritesOf(book) }))
            .filter(book => !needed || book[needed] > 0);
        const book = order.length ? sortBy(books, ...order)[0] : books[Math.floor(Math.random() * books.length)];
        return { ...found(book, emptyMessage), average_rating: book.avg_rating };
    };
    on('GET', '/books/random', EVERYONE, pickOne('', 'There are no books yet.'));
    on('GET', '/books/top-rated', EVERYONE, pickOne('rating_count', 'No book is rated yet.', '-avg_rating', '-rating_count'));
    on('GET', '/books/most-favorited', EVERYONE, pickOne('favorites_count', 'No book is a favorite yet.', '-favorites_count'));

    on('GET', '/books/:id', EVERYONE, ({ params }) => {
        const book = theBook(check.id(params.id));
        const { authors, genres, ...details } = bookRow(book);
        const named = (list, ids) => ids.map(id => byId(list, id)).filter(Boolean).map(({ id, name }) => ({ id, name }));
        return {
            book: details, authors: named(db.authors, book.author_ids), genres: named(db.genres, book.genre_ids),
            favorites_count: favoritesOf(book)
        };
    });

    on('GET', '/books/:id/copies', EVERYONE, ({ params }) => {
        const bookId = check.id(params.id);
        return sortBy(db.copies.filter(copy => copy.book_id === bookId).map(copy => ({
            id: copy.id, barcode: copy.barcode, is_available: copy.is_available, branch_name: byId(db.branches, copy.branch_id).name
        })), 'branch_name');
    });

    /** Read a book’s details, authors and genres from the staff form. */
    function readBook(body, bookId) {
        const book = {
            title: check.text(body.title, 'Title', { max: 500, required: true }),
            subtitle: check.text(body.subtitle, 'Subtitle', { max: 500 }),
            description: check.text(body.description, 'Description', { max: 10000 }),
            isbn_10: check.text(body.isbn_10, 'ISBN-10', { max: 10 }),
            isbn_13: check.text(body.isbn_13, 'ISBN-13', { max: 13 }),
            language_code: check.text(body.language_code, 'Language code', { max: 16 }),
            page_count: check.integer(body.page_count, 'Pages', { min: 1, max: 100000 }),
            release_date: check.date(body.release_date, 'Release date'),
            publisher_id: body.publisher_id ? check.id(body.publisher_id, 'Publisher ID') : null,
            cover_url: check.webAddress(body.cover_url, 'Cover address', 255),
            author_ids: check.idList(body.author_ids, 'Author IDs'),
            genre_ids: check.idList(body.genre_ids, 'Genre IDs')
        };
        if (book.isbn_13 && db.books.some(item => item.id !== bookId && item.isbn_13 === book.isbn_13)) {
            throw new HttpError(409, 'Another book has that ISBN-13.');
        }
        const known = book.author_ids.every(id => byId(db.authors, id)) && book.genre_ids.every(id => byId(db.genres, id))
            && (!book.publisher_id || byId(db.publishers, book.publisher_id));
        if (!known) throw new HttpError(409, 'One of those items doesn’t exist. Check the IDs.');
        return book;
    }

    on('POST', '/books', STAFF, ({ body }) => {
        const book = readBook(body);
        const id = db.nextId++;
        db.books.push({ id, ...book, created_at: now() });
        return { id };
    });

    on('PUT', '/books/:id', STAFF, ({ body, params }) => {
        const bookId = check.id(params.id);
        const book = readBook(body, bookId);
        Object.assign(theBook(bookId), book);
        return { ok: true };
    });

    on('DELETE', '/books/:id', STAFF, ({ params }) => {
        const book = theBook(check.id(params.id));
        const copies = new Set(db.copies.filter(copy => copy.book_id === book.id).map(copy => copy.id));
        if (db.loans.some(loan => copies.has(loan.copy_id) && isOut(loan))) {
            throw new HttpError(409, 'A copy of this book is still out on loan.');
        }
        const others = row => row.book_id !== book.id;
        db.books = db.books.filter(item => item !== book);
        db.loans = db.loans.filter(loan => !copies.has(loan.copy_id));
        ['copies', 'ratings', 'favorites'].forEach(table => { db[table] = db[table].filter(others); });
        db.collections.forEach(collection => { collection.items = collection.items.filter(others); });
        return { ok: true };
    });

    // Ratings, reviews and favorites ----------------------------------------
    on('GET', '/books/:id/summary', MEMBERS, ({ user, params }) => {
        const bookId = check.id(params.id);
        return { my_rating: db.ratings.find(item => item.user_id === user.id && item.book_id === bookId) || null };
    });

    on('POST', '/books/:id/rating', MEMBERS, ({ user, body, params }) => {
        const bookId = check.id(params.id);
        const rating = check.integer(body.rating, 'Rating', { min: 1, max: 5, required: true });
        const review = check.text(body.review, 'Your review', { max: 1000 });
        theBook(bookId);
        const mine = db.ratings.find(item => item.user_id === user.id && item.book_id === bookId);
        if (mine) Object.assign(mine, { rating, review, updated_at: now() });
        else {
            db.ratings.push({
                id: db.nextId++, user_id: user.id, book_id: bookId, rating, review, created_at: now(), updated_at: now()
            });
        }
        return { ok: true };
    });

    const REVIEW_ORDER = {
        newest: ['-created_at'], oldest: ['created_at'],
        highest_rating: ['-rating', '-created_at'], lowest_rating: ['rating', '-created_at']
    };

    on('GET', '/reviews', EVERYONE, ({ query }) => {
        const bookId = query.book_id === undefined ? null : check.id(query.book_id);
        const reviews = db.ratings.filter(item => item.review && (!bookId || item.book_id === bookId)).map(item => {
            const book = byId(db.books, item.book_id);
            return {
                ...item, username: byId(db.users, item.user_id).username, book_title: book.title,
                cover_url: book.cover_url || null, authors: authorsOf(book), genres: genresOf(book)
            };
        });
        const { rows, pagination } = page(
            sortBy(reviews, ...pick(REVIEW_ORDER, query.sort, 'newest'), '-id'), check.paging(query, 20)
        );
        return { reviews: rows, pagination };
    });

    on('DELETE', '/reviews/:id', MEMBERS, ({ user, params }) => {
        const review = found(byId(db.ratings, check.id(params.id)), 'That review doesn’t exist.');
        if (review.user_id !== user.id && user.role === 'member') {
            throw new HttpError(403, 'You can only delete your own reviews.');
        }
        db.ratings = db.ratings.filter(item => item !== review);
        return { ok: true };
    });

    /** Add the book to the member’s favorites, or take it out if it is there. */
    on('POST', '/books/:id/favorite', MEMBERS, ({ user, params }) => {
        const bookId = check.id(params.id);
        const favorite = db.favorites.find(item => item.user_id === user.id && item.book_id === bookId);
        if (favorite) db.favorites = db.favorites.filter(item => item !== favorite);
        else db.favorites.push({ user_id: user.id, book_id: theBook(bookId).id, created_at: now() });
        return { favorited: !favorite };
    });

    on('GET', '/me/favorites', MEMBERS, ({ user }) => sortBy(
        db.favorites.filter(item => item.user_id === user.id)
            .map(item => bookRow(theBook(item.book_id), { favorited_at: item.created_at })), '-favorited_at'
    ));

    // Loans -----------------------------------------------------------------
    function loansOf(user, test) {
        return db.loans.filter(loan => loan.user_id === user.id && test(loan)).map(loan => {
            const copy = byId(db.copies, loan.copy_id);
            const book = theBook(copy.book_id);
            return {
                ...loan, book_id: book.id, barcode: copy.barcode, title: book.title, cover_url: book.cover_url || null,
                page_count: book.page_count || null, authors: authorsOf(book), genres: genresOf(book)
            };
        });
    }

    on('GET', '/me/loans', MEMBERS, ({ user }) => ({
        loans: sortBy(loansOf(user, isOut), 'due_at').map(loan => ({ ...loan, current_late_fee: lateFee(loan.due_at) }))
    }));

    on('GET', '/me/loans/history', MEMBERS, ({ user }) => ({
        loans: sortBy(loansOf(user, loan => loan.status === 'returned'), '-returned_at').slice(0, 50)
    }));

    on('POST', '/me/loans', MEMBERS, ({ user, body }) => {
        const bookId = check.id(body.book_id, 'Book ID');
        const days = body.duration_days ?? 14;
        if (!LOAN_DAYS.includes(days)) throw new HttpError(400, 'Borrow a book for 7, 14, 21 or 30 days.');
        const out = loansOf(user, isOut);
        if (out.some(loan => loan.book_id === bookId)) throw new HttpError(409, 'You already have this book.');
        if (out.length >= MAX_LOANS) throw new HttpError(409, `You can have ${MAX_LOANS} books out at a time. Return one first.`);
        const copy = db.copies.find(item => item.book_id === bookId && item.is_available);
        if (!copy) throw new HttpError(409, 'All copies of this book are out.');
        copy.is_available = false;
        const loan = {
            id: db.nextId++, user_id: user.id, copy_id: copy.id, borrowed_at: now(),
            due_at: new Date(Date.now() + days * DAY).toISOString(), returned_at: null, status: 'active', late_fee: 0
        };
        db.loans.push(loan);
        return { ok: true, loan_id: loan.id, due_date: loan.due_at };
    });

    /** Find one of the member’s own loans that is still out. */
    const theLoan = (user, params) => found(
        db.loans.find(loan => loan.id === check.id(params.id) && loan.user_id === user.id && isOut(loan)),
        'That loan doesn’t exist, or the book is already back.'
    );

    on('POST', '/me/loans/:id/return', MEMBERS, ({ user, params }) => {
        const loan = theLoan(user, params);
        Object.assign(loan, { status: 'returned', returned_at: now(), late_fee: lateFee(loan.due_at) });
        byId(db.copies, loan.copy_id).is_available = true;
        return { ok: true, late_fee: loan.late_fee };
    });

    on('POST', '/me/loans/:id/extend', MEMBERS, ({ user, body, params }) => {
        const days = check.integer(body.days, 'Days', { min: 1, max: 7, required: true });
        const loan = theLoan(user, params);
        if (new Date(loan.due_at) < new Date()) throw new HttpError(409, 'This book is overdue. Return it first.');
        const due = new Date(new Date(loan.due_at).getTime() + days * DAY);
        if (due - new Date(loan.borrowed_at) > MAX_LOAN_LENGTH * DAY) {
            throw new HttpError(409, `You can keep a book for ${MAX_LOAN_LENGTH} days in total.`);
        }
        loan.due_at = due.toISOString();
        return { ok: true, new_due_date: loan.due_at };
    });

    // Collections -----------------------------------------------------------
    const theCollection = (user, params) => found(
        db.collections.find(item => item.id === check.id(params.id) && item.user_id === user.id),
        'That collection doesn’t exist.'
    );

    on('GET', '/me/collections', MEMBERS, ({ user }) => sortBy(
        db.collections.filter(item => item.user_id === user.id)
            .map(({ items, ...collection }) => ({ ...collection, book_count: items.length })), '-created_at', '-id'
    ));

    on('POST', '/me/collections', MEMBERS, ({ user, body }) => {
        const name = check.text(body.name, 'Name', { max: 255, required: true });
        const description = check.text(body.description, 'Description', { max: 1000 });
        const isPublic = check.boolean(body.is_public ?? false, 'Public');
        const id = db.nextId++;
        db.collections.push({ id, user_id: user.id, name, description, is_public: isPublic, created_at: now(), items: [] });
        return { id };
    });

    on('PUT', '/me/collections/:id', MEMBERS, ({ user, body, params }) => {
        const collection = theCollection(user, params);
        const changes = {};
        if (body.name !== undefined) changes.name = check.text(body.name, 'Name', { max: 255, required: true });
        if (body.description !== undefined) changes.description = check.text(body.description, 'Description', { max: 1000 });
        if (body.is_public !== undefined) changes.is_public = check.boolean(body.is_public, 'Public');
        if (!Object.keys(changes).length) throw new HttpError(400, 'There is nothing to change.');
        Object.assign(collection, changes);
        return { ok: true };
    });

    on('DELETE', '/me/collections/:id', MEMBERS, ({ user, params }) => {
        const collection = theCollection(user, params);
        db.collections = db.collections.filter(item => item !== collection);
        return { ok: true };
    });

    on('GET', '/me/collections/:id/books', MEMBERS, ({ user, params }) => sortBy(
        theCollection(user, params).items.map(item => bookRow(theBook(item.book_id), { added_at: item.added_at, note: item.note })),
        '-added_at'
    ));

    on('POST', '/me/collections/:id/books', MEMBERS, ({ user, body, params }) => {
        const collection = theCollection(user, params);
        const bookId = check.id(body.book_id, 'Book ID');
        const note = check.text(body.note, 'Note', { max: 1000 });
        if (collection.items.some(item => item.book_id === bookId)) {
            throw new HttpError(409, 'This book is already in that collection.');
        }
        if (!byId(db.books, bookId)) throw new HttpError(409, 'One of those items doesn’t exist. Check the IDs.');
        collection.items.push({ book_id: bookId, note, added_at: now() });
        return { ok: true };
    });

    on('DELETE', '/me/collections/:id/books/:bookId', MEMBERS, ({ user, params }) => {
        const collection = theCollection(user, params);
        const item = found(collection.items.find(entry => entry.book_id === check.id(params.bookId)), 'That book isn’t in this collection.');
        collection.items = collection.items.filter(entry => entry !== item);
        return { ok: true };
    });

    // -----------------------------------------------------------------------
    // Answering
    // -----------------------------------------------------------------------
    async function answer(address, { method = 'GET', body } = {}) {
        const url = new URL(address, location.origin);
        const route = routes.find(item => item.method === method && item.pattern.test(url.pathname));
        if (!route) throw new HttpError(404, 'There is nothing at this address.');
        await ready();
        const user = byId(db.users, db.signedInAs);
        if (route.access) {
            if (!user?.is_active) {
                db.signedInAs = null;
                throw new HttpError(401, 'Sign in to do that.');
            }
            if (!route.access.includes(user.role)) throw new HttpError(403, 'Your account can’t do that.');
        }
        const values = url.pathname.match(route.pattern).slice(1).map(decodeURIComponent);
        return route.answer({
            user,
            params: Object.fromEntries(route.names.map((name, i) => [name, values[i]])),
            query: Object.fromEntries(url.searchParams),
            body: body ? JSON.parse(body) : {}
        });
    }

    const reply = (data, status = 200) => new Response(JSON.stringify(data), {
        status, headers: { 'Content-Type': 'application/json' }
    });

    // The pages ask for addresses that start with "/". Those are answered here.
    window.fetch = async (address, options) => {
        if (typeof address !== 'string' || !address.startsWith('/')) return loadFile(address, options);
        try {
            const data = await answer(address, options);
            if (options?.method && options.method !== 'GET') save();
            return reply(data);
        } catch (error) {
            if (error instanceof HttpError) return reply({ error: error.message }, error.status);
            console.error(`${options?.method || 'GET'} ${address} failed:`, error);
            return reply({ error: 'Something went wrong on our side. Try again.' }, 500);
        }
    };

    return {
        /** The preset people, as they are now: someone may have renamed or removed them. */
        async signIns() {
            await ready();
            return Object.keys(PRESETS.signIns).map(name => PRESETS.users.find(([, username]) => username === name)[0])
                .map(id => byId(db.users, id)).filter(user => user?.is_active && user.password?.open)
                .map(user => ({ username: user.username, role: user.role, password: user.password.open }));
        },
        startOver() {
            db = null;
            sessionStorage.clear();
        }
    };
})();
