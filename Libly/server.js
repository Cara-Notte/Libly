const path = require('path');
const express = require('express');
const cookieParser = require('cookie-parser');
const { getPool, transaction } = require('./db');
const check = require('./validate');
const {
  production, headers, sameSiteOnly, limits, signedIn, only, startSession, endSession,
  hashPassword, passwordMatches, needsRehash, audit
} = require('./security');

const { HttpError } = check;
const ROLES = ['member', 'librarian', 'admin'];
const LOAN_DAYS = [7, 14, 21, 30];
const MAX_LOANS = 10;
const MAX_LOAN_LENGTH = 60;
const DAY = 24 * 60 * 60 * 1000;
const OUT = "('active', 'late')";

const app = express();
app.disable('x-powered-by');
if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY));

app.use(headers);
app.use(express.static(path.join(__dirname, 'public')));
app.use(limits.requests);
app.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
app.use(sameSiteOnly);
app.use(express.json({ limit: '32kb' }));
app.use(cookieParser());
app.use((req, res, next) => {
  // Routes can read any field without checking that a body was sent.
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) req.body = {};
  next();
});

const staff = [signedIn, only('librarian', 'admin')];
const admin = [signedIn, only('admin')];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
async function query(sql, params) {
  const [rows] = await getPool().query(sql, params);
  return rows;
}

const found = (row, message) => row || (() => { throw new HttpError(404, message); })();

/** Late fee in rupiah: 2,000 for the first day and 1,000 for each day after. */
function lateFee(dueAt) {
  const daysLate = Math.floor((Date.now() - new Date(dueAt)) / DAY);
  return daysLate > 0 ? 2000 + (daysLate - 1) * 1000 : 0;
}

/**
 * Add `authors` and `genres` (comma-separated names) to rows that refer to
 * a book, so the client can label and colour a book without a request each.
 * `key` is the property of each row that holds the book id.
 */
async function attachBookNames(rows, key = 'id') {
  if (!rows.length) return rows;
  const ids = [...new Set(rows.map(row => row[key]))];
  const authors = await query(
    `SELECT ba.book_id, a.name
     FROM book_authors ba JOIN authors a ON a.id = ba.author_id
     WHERE ba.book_id IN (?) ORDER BY ba.author_order`, [ids]
  );
  const genres = await query(
    `SELECT bg.book_id, g.name
     FROM book_genres bg JOIN genres g ON g.id = bg.genre_id
     WHERE bg.book_id IN (?) ORDER BY g.name`, [ids]
  );
  const byBook = list => {
    const names = new Map();
    for (const { book_id: book, name } of list) names.set(book, (names.get(book) || new Set()).add(name));
    return book => [...(names.get(book) || [])].join(', ');
  };
  const [authorsOf, genresOf] = [byBook(authors), byBook(genres)];
  rows.forEach(row => {
    row.authors = authorsOf(row[key]);
    row.genres = genresOf(row[key]);
  });
  return rows;
}

const pagination = ({ page, limit }, total) => ({ page, limit, total, totalPages: Math.ceil(total / limit) });

/** Refuse to remove an account that still has books out, or the only admin. */
async function checkCanRemove(conn, userId, messages) {
  const [admins] = await conn.query("SELECT id FROM users WHERE role = 'admin' AND is_active = 1 FOR UPDATE");
  if (admins.length === 1 && admins[0].id === userId) throw new HttpError(409, messages.onlyAdmin);
  const [loans] = await conn.query(`SELECT id FROM loans WHERE user_id = ? AND status IN ${OUT} LIMIT 1 FOR UPDATE`, [userId]);
  if (loans.length) throw new HttpError(409, messages.booksOut);
}

// ---------------------------------------------------------------------------
// Accounts
// ---------------------------------------------------------------------------
app.post('/users', limits.signUps, async (req, res) => {
  const username = check.username(req.body.username);
  const password = check.newPassword(req.body.password, username);
  const email = check.email(req.body.email);
  const hash = await hashPassword(password);
  const { insertId } = await query(
    'INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)', [username, email, hash]
  );
  await audit(insertId, 'account.created', 'user', insertId);
  res.status(201).json({ id: insertId });
});

app.post('/users/login', limits.signIns, limits.signInsToAccount, async (req, res) => {
  const username = check.text(req.body.username, 'Username', { max: 100, required: true }).normalize('NFKC');
  const password = check.givenPassword(req.body.password, 'Password');
  const [user] = await query(
    'SELECT id, username, role, is_active, password_hash FROM users WHERE username = ?', [username]
  );
  if (!await passwordMatches(password, user) || !user.is_active) {
    if (user) await audit(user.id, 'sign_in.failed', 'user', user.id);
    throw new HttpError(400, 'That username and password don’t match.');
  }
  if (needsRehash(user.password_hash)) {
    user.password_hash = await hashPassword(password);
    await query('UPDATE users SET password_hash = ? WHERE id = ?', [user.password_hash, user.id]);
  }
  await query('UPDATE users SET last_login_at = NOW() WHERE id = ?', [user.id]);
  await audit(user.id, 'sign_in', 'user', user.id);
  startSession(res, user);
  res.json({ user: { id: user.id, username: user.username, role: user.role } });
});

app.post('/users/logout', (req, res) => {
  endSession(res);
  res.json({ ok: true });
});

app.get('/users', signedIn, async (req, res) => {
  const columns = req.user.role === 'admin' ? 'id, username, created_at, role, is_active' : 'id, username, created_at';
  const filter = req.user.role === 'admin' ? '' : 'WHERE is_active = 1';
  res.json(await query(`SELECT ${columns} FROM users ${filter} ORDER BY id`));
});

app.put('/users/:id', admin, async (req, res) => {
  const userId = check.id(req.params.id);
  if (userId === req.user.id) throw new HttpError(400, 'You can’t change your own account type or access.');
  const changes = {};
  if (req.body.role !== undefined) {
    if (!ROLES.includes(req.body.role)) throw new HttpError(400, 'That account type doesn’t exist.');
    changes.role = req.body.role;
  }
  if (req.body.is_active !== undefined) changes.is_active = check.boolean(req.body.is_active, 'Active');
  const names = Object.keys(changes);
  if (!names.length) throw new HttpError(400, 'There is nothing to change.');
  const { affectedRows } = await query(
    `UPDATE users SET ${names.map(name => `${name} = ?`).join(', ')} WHERE id = ?`, [...Object.values(changes), userId]
  );
  found(affectedRows, 'That member doesn’t exist.');
  await audit(req.user.id, 'user.updated', 'user', userId, changes);
  res.json({ ok: true });
});

app.delete('/users/:id', admin, async (req, res) => {
  const userId = check.id(req.params.id);
  if (userId === req.user.id) throw new HttpError(400, 'Delete your own account from Account settings.');
  const username = await transaction(async conn => {
    const [[user]] = await conn.query('SELECT username FROM users WHERE id = ? FOR UPDATE', [userId]);
    found(user, 'That member doesn’t exist.');
    await checkCanRemove(conn, userId, {
      onlyAdmin: 'This is the only admin.', booksOut: 'This member still has books out.'
    });
    await conn.query('DELETE FROM users WHERE id = ?', [userId]);
    return user.username;
  });
  await audit(req.user.id, 'user.deleted', 'user', userId, { username });
  res.json({ ok: true });
});

app.get('/me/profile', signedIn, async (req, res) => {
  const [profile] = await query('SELECT id, username, email, role, created_at FROM users WHERE id = ?', [req.user.id]);
  res.json(profile);
});

app.put('/me/profile', signedIn, async (req, res) => {
  const changes = {};
  if (req.body.username !== undefined && req.body.username !== req.user.username) {
    changes.username = check.username(req.body.username);
  }
  if (req.body.email !== undefined) changes.email = check.email(req.body.email);
  const names = Object.keys(changes);
  if (names.length) {
    await query(
      `UPDATE users SET ${names.map(name => `${name} = ?`).join(', ')} WHERE id = ?`,
      [...Object.values(changes), req.user.id]
    );
    await audit(req.user.id, 'profile.updated', 'user', req.user.id, { fields: names });
  }
  res.json({ ok: true, username: changes.username || req.user.username });
});

/** Read the account and stop unless `password` is its current one. */
async function confirmPassword(req, password, message) {
  const [user] = await query('SELECT id, password_hash FROM users WHERE id = ?', [req.user.id]);
  if (!await passwordMatches(password, user)) throw new HttpError(400, message);
  return user;
}

app.put('/me/password', signedIn, limits.passwordChecks, async (req, res) => {
  const current = check.givenPassword(req.body.currentPassword, 'Current password');
  const user = await confirmPassword(req, current, 'Your current password isn’t right.');
  const password = check.newPassword(req.body.newPassword, req.user.username);
  user.password_hash = await hashPassword(password);
  await query('UPDATE users SET password_hash = ? WHERE id = ?', [user.password_hash, user.id]);
  await audit(user.id, 'password.changed', 'user', user.id);
  startSession(res, user);
  res.json({ ok: true });
});

app.delete('/me/account', signedIn, limits.passwordChecks, async (req, res) => {
  const password = check.givenPassword(req.body.password, 'Password');
  await confirmPassword(req, password, 'That password isn’t right.');
  await transaction(async conn => {
    await conn.query('SELECT id FROM users WHERE id = ? FOR UPDATE', [req.user.id]);
    await checkCanRemove(conn, req.user.id, {
      onlyAdmin: 'You’re the only admin. Make someone else an admin first.',
      booksOut: 'Return your books before you delete your account.'
    });
    await conn.query('DELETE FROM users WHERE id = ?', [req.user.id]);
  });
  await audit(null, 'account.deleted', 'user', req.user.id);
  endSession(res);
  res.json({ ok: true });
});

// ---------------------------------------------------------------------------
// Books
// ---------------------------------------------------------------------------
const BOOK_ORDER = {
  title_asc: 'b.title ASC',
  title_desc: 'b.title DESC',
  release_date_asc: 'b.release_date ASC',
  release_date_desc: 'b.release_date DESC',
  popularity_asc: 'ar.avg_rating ASC',
  popularity_desc: 'ar.avg_rating DESC'
};
const pickOrder = (orders, sort, fallback) => (Object.hasOwn(orders, String(sort)) ? orders[sort] : orders[fallback]);

app.get('/books', async (req, res) => {
  const paging = check.paging(req.query, 50);
  const books = await query(
    `SELECT b.*, ar.avg_rating, ar.rating_count
     FROM books b
     LEFT JOIN book_avg_ratings ar ON ar.book_id = b.id
     ORDER BY ${pickOrder(BOOK_ORDER, req.query.sort, 'title_asc')}, b.id
     LIMIT ? OFFSET ?`, [paging.limit, paging.offset]
  );
  const [{ total }] = await query('SELECT COUNT(*) AS total FROM books');
  res.json({ books: await attachBookNames(books), pagination: pagination(paging, total) });
});

const SEARCH_MATCHES = {
  title: `SELECT id FROM books
          WHERE MATCH(title, subtitle, description) AGAINST (? IN NATURAL LANGUAGE MODE) OR title LIKE ?`,
  author: `SELECT ba.book_id FROM book_authors ba JOIN authors a ON a.id = ba.author_id
           WHERE MATCH(a.name) AGAINST (? IN NATURAL LANGUAGE MODE) OR a.name LIKE ?`,
  genre: `SELECT bg.book_id FROM book_genres bg JOIN genres g ON g.id = bg.genre_id
          WHERE MATCH(g.name) AGAINST (? IN NATURAL LANGUAGE MODE) OR g.name LIKE ?`
};

app.get('/books/search', async (req, res) => {
  const words = check.queryText(req.query.q);
  const attribute = check.queryText(req.query.attribute).toLowerCase();
  const matches = Object.hasOwn(SEARCH_MATCHES, attribute) ? [SEARCH_MATCHES[attribute]] : Object.values(SEARCH_MATCHES);
  const like = `%${words.replace(/[\\%_]/g, '\\$&')}%`;
  const books = await query(
    `SELECT b.*, ar.avg_rating, ar.rating_count,
            (SELECT COUNT(*) FROM favorites f WHERE f.book_id = b.id) AS favorites_count,
            (SELECT COUNT(*) FROM book_copies bc WHERE bc.book_id = b.id) AS total_copies,
            (SELECT COUNT(*) FROM book_copies bc WHERE bc.book_id = b.id AND bc.is_available = 1) AS available_copies
     FROM books b
     LEFT JOIN book_avg_ratings ar ON ar.book_id = b.id
     ${words ? `WHERE b.id IN (${matches.join(' UNION ')})` : ''}
     ORDER BY ${words ? 'ar.avg_rating DESC, b.title ASC' : 'b.created_at DESC'}
     LIMIT 100`, words ? matches.flatMap(() => [words, like]) : []
  );
  res.json(await attachBookNames(books));
});

/** The one book that comes first in this order, for the picks on the homepage. */
const pickOne = (having, order, emptyMessage) => async (req, res) => {
  const books = await query(
    `SELECT b.*, ar.avg_rating, ar.avg_rating AS average_rating, ar.rating_count,
            (SELECT COUNT(*) FROM favorites f WHERE f.book_id = b.id) AS favorites_count
     FROM books b
     LEFT JOIN book_avg_ratings ar ON ar.book_id = b.id
     ${having ? `HAVING ${having}` : ''} ORDER BY ${order} LIMIT 1`
  );
  found(books.length, emptyMessage);
  res.json((await attachBookNames(books))[0]);
};

app.get('/books/random', pickOne('', 'RAND()', 'There are no books yet.'));
app.get('/books/top-rated', pickOne('rating_count > 0', 'ar.avg_rating DESC, ar.rating_count DESC', 'No book is rated yet.'));
app.get('/books/most-favorited', pickOne('favorites_count > 0', 'favorites_count DESC', 'No book is a favorite yet.'));

app.get('/books/:id', async (req, res) => {
  const bookId = check.id(req.params.id);
  const [book] = await query(
    `SELECT b.*, ar.avg_rating, ar.rating_count
     FROM books b LEFT JOIN book_avg_ratings ar ON ar.book_id = b.id
     WHERE b.id = ?`, [bookId]
  );
  found(book, 'We don’t have that book.');
  const authors = await query(
    `SELECT a.id, a.name FROM book_authors ba JOIN authors a ON a.id = ba.author_id
     WHERE ba.book_id = ? ORDER BY ba.author_order`, [bookId]
  );
  const genres = await query(
    'SELECT g.id, g.name FROM book_genres bg JOIN genres g ON g.id = bg.genre_id WHERE bg.book_id = ?', [bookId]
  );
  const [{ favorites }] = await query('SELECT COUNT(*) AS favorites FROM favorites WHERE book_id = ?', [bookId]);
  res.json({ book, authors, genres, favorites_count: favorites });
});

app.get('/books/:id/copies', async (req, res) => {
  res.json(await query(
    `SELECT c.id, c.barcode, c.is_available, br.name AS branch_name
     FROM book_copies c JOIN branches br ON br.id = c.branch_id
     WHERE c.book_id = ? ORDER BY br.name`, [check.id(req.params.id)]
  ));
});

/** Read a book’s details, authors and genres from the staff form. */
function readBook(body) {
  return {
    details: {
      title: check.text(body.title, 'Title', { max: 500, required: true }),
      subtitle: check.text(body.subtitle, 'Subtitle', { max: 500 }),
      description: check.text(body.description, 'Description', { max: 10000 }),
      isbn_10: check.text(body.isbn_10, 'ISBN-10', { max: 10 }),
      isbn_13: check.text(body.isbn_13, 'ISBN-13', { max: 13 }),
      language_code: check.text(body.language_code, 'Language code', { max: 16 }),
      page_count: check.integer(body.page_count, 'Pages', { min: 1, max: 100000 }),
      release_date: check.date(body.release_date, 'Release date'),
      publisher_id: body.publisher_id ? check.id(body.publisher_id, 'Publisher ID') : null,
      cover_url: check.webAddress(body.cover_url, 'Cover address', 255)
    },
    authors: check.idList(body.author_ids, 'Author IDs'),
    genres: check.idList(body.genre_ids, 'Genre IDs')
  };
}

async function saveBookNames(conn, bookId, { authors, genres }) {
  await conn.query('DELETE FROM book_authors WHERE book_id = ?', [bookId]);
  await conn.query('DELETE FROM book_genres WHERE book_id = ?', [bookId]);
  if (authors.length) {
    await conn.query('INSERT INTO book_authors (book_id, author_id, author_order) VALUES ?',
      [authors.map((author, i) => [bookId, author, i + 1])]);
  }
  if (genres.length) {
    await conn.query('INSERT INTO book_genres (book_id, genre_id) VALUES ?', [genres.map(genre => [bookId, genre])]);
  }
}

app.post('/books', staff, async (req, res) => {
  const book = readBook(req.body);
  const columns = Object.keys(book.details);
  const bookId = await transaction(async conn => {
    const [{ insertId }] = await conn.query(
      `INSERT INTO books (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`, Object.values(book.details)
    );
    await saveBookNames(conn, insertId, book);
    return insertId;
  });
  await audit(req.user.id, 'book.created', 'book', bookId, { title: book.details.title });
  res.status(201).json({ id: bookId });
});

app.put('/books/:id', staff, async (req, res) => {
  const bookId = check.id(req.params.id);
  const book = readBook(req.body);
  await transaction(async conn => {
    const [[existing]] = await conn.query('SELECT id FROM books WHERE id = ? FOR UPDATE', [bookId]);
    found(existing, 'We don’t have that book.');
    await conn.query(
      `UPDATE books SET ${Object.keys(book.details).map(name => `${name} = ?`).join(', ')} WHERE id = ?`,
      [...Object.values(book.details), bookId]
    );
    await saveBookNames(conn, bookId, book);
  });
  await audit(req.user.id, 'book.updated', 'book', bookId, { title: book.details.title });
  res.json({ ok: true });
});

app.delete('/books/:id', staff, async (req, res) => {
  const bookId = check.id(req.params.id);
  const title = await transaction(async conn => {
    const [[book]] = await conn.query('SELECT title FROM books WHERE id = ? FOR UPDATE', [bookId]);
    found(book, 'We don’t have that book.');
    const [[loan]] = await conn.query(
      `SELECT l.id FROM loans l JOIN book_copies c ON c.id = l.copy_id
       WHERE c.book_id = ? AND l.status IN ${OUT} LIMIT 1 FOR UPDATE`, [bookId]
    );
    if (loan) throw new HttpError(409, 'A copy of this book is still out on loan.');
    await conn.query('DELETE FROM books WHERE id = ?', [bookId]);
    return book.title;
  });
  await audit(req.user.id, 'book.deleted', 'book', bookId, { title });
  res.json({ ok: true });
});

// ---------------------------------------------------------------------------
// Ratings, reviews and favorites
// ---------------------------------------------------------------------------
app.get('/books/:id/summary', signedIn, async (req, res) => {
  const [mine] = await query(
    'SELECT rating, review, created_at, updated_at FROM ratings WHERE user_id = ? AND book_id = ?',
    [req.user.id, check.id(req.params.id)]
  );
  res.json({ my_rating: mine || null });
});

app.post('/books/:id/rating', signedIn, async (req, res) => {
  const bookId = check.id(req.params.id);
  const rating = check.integer(req.body.rating, 'Rating', { min: 1, max: 5, required: true });
  const review = check.text(req.body.review, 'Your review', { max: 1000 });
  await query(
    `INSERT INTO ratings (user_id, book_id, rating, review) VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE rating = VALUES(rating), review = VALUES(review)`, [req.user.id, bookId, rating, review]
  );
  res.json({ ok: true });
});

const REVIEW_ORDER = {
  newest: 'r.created_at DESC',
  oldest: 'r.created_at ASC',
  highest_rating: 'r.rating DESC, r.created_at DESC',
  lowest_rating: 'r.rating ASC, r.created_at DESC'
};

app.get('/reviews', async (req, res) => {
  const paging = check.paging(req.query, 20);
  const bookId = req.query.book_id === undefined ? null : check.id(req.query.book_id);
  const filter = `r.review IS NOT NULL AND r.review != ''${bookId ? ' AND r.book_id = ?' : ''}`;
  const params = bookId ? [bookId] : [];
  const reviews = await query(
    `SELECT r.*, u.username, b.title AS book_title, b.cover_url
     FROM ratings r JOIN users u ON u.id = r.user_id JOIN books b ON b.id = r.book_id
     WHERE ${filter}
     ORDER BY ${pickOrder(REVIEW_ORDER, req.query.sort, 'newest')}, r.id DESC
     LIMIT ? OFFSET ?`, [...params, paging.limit, paging.offset]
  );
  const [{ total }] = await query(`SELECT COUNT(*) AS total FROM ratings r WHERE ${filter}`, params);
  res.json({ reviews: await attachBookNames(reviews, 'book_id'), pagination: pagination(paging, total) });
});

app.delete('/reviews/:id', signedIn, async (req, res) => {
  const reviewId = check.id(req.params.id);
  const [review] = await query('SELECT user_id, book_id FROM ratings WHERE id = ?', [reviewId]);
  found(review, 'That review doesn’t exist.');
  const own = review.user_id === req.user.id;
  if (!own && req.user.role === 'member') throw new HttpError(403, 'You can only delete your own reviews.');
  await query('DELETE FROM ratings WHERE id = ?', [reviewId]);
  if (!own) await audit(req.user.id, 'review.deleted', 'review', reviewId, review);
  res.json({ ok: true });
});

/** Add the book to the member’s favorites, or take it out if it is there. */
app.post('/books/:id/favorite', signedIn, async (req, res) => {
  const bookId = check.id(req.params.id);
  const { affectedRows } = await query('DELETE FROM favorites WHERE user_id = ? AND book_id = ?', [req.user.id, bookId]);
  if (!affectedRows) await query('INSERT IGNORE INTO favorites (user_id, book_id) SELECT ?, id FROM books WHERE id = ?', [req.user.id, bookId]);
  if (!affectedRows) {
    const [favorite] = await query('SELECT book_id FROM favorites WHERE user_id = ? AND book_id = ?', [req.user.id, bookId]);
    found(favorite, 'We don’t have that book.');
  }
  res.json({ favorited: !affectedRows });
});

app.get('/me/favorites', signedIn, async (req, res) => {
  res.json(await attachBookNames(await query(
    `SELECT b.*, ar.avg_rating, ar.rating_count, f.created_at AS favorited_at
     FROM favorites f JOIN books b ON b.id = f.book_id
     LEFT JOIN book_avg_ratings ar ON ar.book_id = b.id
     WHERE f.user_id = ? ORDER BY f.created_at DESC`, [req.user.id]
  )));
});

// ---------------------------------------------------------------------------
// Loans
// ---------------------------------------------------------------------------
const LOANS = `SELECT l.*, bc.book_id, bc.barcode, b.title, b.cover_url, b.page_count
               FROM loans l
               JOIN book_copies bc ON bc.id = l.copy_id
               JOIN books b ON b.id = bc.book_id
               WHERE l.user_id = ?`;

app.get('/me/loans', signedIn, async (req, res) => {
  const loans = await query(`${LOANS} AND l.status IN ${OUT} ORDER BY l.due_at`, [req.user.id]);
  loans.forEach(loan => { loan.current_late_fee = lateFee(loan.due_at); });
  res.json({ loans: await attachBookNames(loans, 'book_id') });
});

app.get('/me/loans/history', signedIn, async (req, res) => {
  const loans = await query(`${LOANS} AND l.status = 'returned' ORDER BY l.returned_at DESC LIMIT 50`, [req.user.id]);
  res.json({ loans: await attachBookNames(loans, 'book_id') });
});

app.post('/me/loans', signedIn, async (req, res) => {
  const bookId = check.id(req.body.book_id, 'Book ID');
  const days = req.body.duration_days ?? 14;
  if (!LOAN_DAYS.includes(days)) throw new HttpError(400, 'Borrow a book for 7, 14, 21 or 30 days.');

  const loan = await transaction(async conn => {
    // Locking the member first makes two requests from them wait for each other.
    await conn.query('SELECT id FROM users WHERE id = ? FOR UPDATE', [req.user.id]);
    const [out] = await conn.query(
      `SELECT bc.book_id FROM loans l JOIN book_copies bc ON bc.id = l.copy_id
       WHERE l.user_id = ? AND l.status IN ${OUT}`, [req.user.id]
    );
    if (out.some(item => item.book_id === bookId)) throw new HttpError(409, 'You already have this book.');
    if (out.length >= MAX_LOANS) throw new HttpError(409, `You can have ${MAX_LOANS} books out at a time. Return one first.`);

    const [[copy]] = await conn.query(
      'SELECT id FROM book_copies WHERE book_id = ? AND is_available = 1 LIMIT 1 FOR UPDATE', [bookId]
    );
    if (!copy) throw new HttpError(409, 'All copies of this book are out.');
    await conn.query('UPDATE book_copies SET is_available = 0 WHERE id = ?', [copy.id]);
    const due = new Date(Date.now() + days * DAY);
    const [{ insertId }] = await conn.query(
      'INSERT INTO loans (user_id, copy_id, due_at) VALUES (?, ?, ?)', [req.user.id, copy.id, due]
    );
    return { loan_id: insertId, due_date: due };
  });
  res.json({ ok: true, ...loan });
});

/** Find one of the member’s own loans that is still out, and hold it for this change. */
async function lockLoan(conn, req) {
  const [[loan]] = await conn.query(
    `SELECT * FROM loans WHERE id = ? AND user_id = ? AND status IN ${OUT} FOR UPDATE`,
    [check.id(req.params.id), req.user.id]
  );
  return found(loan, 'That loan doesn’t exist, or the book is already back.');
}

app.post('/me/loans/:id/return', signedIn, async (req, res) => {
  const fee = await transaction(async conn => {
    const loan = await lockLoan(conn, req);
    const owed = lateFee(loan.due_at);
    await conn.query("UPDATE loans SET status = 'returned', returned_at = NOW(), late_fee = ? WHERE id = ?", [owed, loan.id]);
    await conn.query('UPDATE book_copies SET is_available = 1 WHERE id = ?', [loan.copy_id]);
    return owed;
  });
  res.json({ ok: true, late_fee: fee });
});

app.post('/me/loans/:id/extend', signedIn, async (req, res) => {
  const days = check.integer(req.body.days, 'Days', { min: 1, max: 7, required: true });
  const due = await transaction(async conn => {
    const loan = await lockLoan(conn, req);
    if (new Date(loan.due_at) < new Date()) throw new HttpError(409, 'This book is overdue. Return it first.');
    const newDue = new Date(new Date(loan.due_at).getTime() + days * DAY);
    if (newDue - new Date(loan.borrowed_at) > MAX_LOAN_LENGTH * DAY) {
      throw new HttpError(409, `You can keep a book for ${MAX_LOAN_LENGTH} days in total.`);
    }
    await conn.query('UPDATE loans SET due_at = ? WHERE id = ?', [newDue, loan.id]);
    return newDue;
  });
  res.json({ ok: true, new_due_date: due });
});

// ---------------------------------------------------------------------------
// Collections
// ---------------------------------------------------------------------------
/** Stop unless the collection in the URL belongs to the member. */
async function ownCollection(req, res, next) {
  req.collectionId = check.id(req.params.id);
  const [collection] = await query(
    'SELECT id FROM collections WHERE id = ? AND user_id = ?', [req.collectionId, req.user.id]
  );
  found(collection, 'That collection doesn’t exist.');
  next();
}

app.get('/me/collections', signedIn, async (req, res) => {
  res.json(await query(
    `SELECT c.*, (SELECT COUNT(*) FROM collection_items ci WHERE ci.collection_id = c.id) AS book_count
     FROM collections c WHERE c.user_id = ? ORDER BY c.created_at DESC, c.id DESC`, [req.user.id]
  ));
});

app.post('/me/collections', signedIn, async (req, res) => {
  const name = check.text(req.body.name, 'Name', { max: 255, required: true });
  const description = check.text(req.body.description, 'Description', { max: 1000 });
  const isPublic = check.boolean(req.body.is_public ?? false, 'Public');
  const { insertId } = await query(
    'INSERT INTO collections (user_id, name, description, is_public) VALUES (?, ?, ?, ?)',
    [req.user.id, name, description, isPublic]
  );
  res.status(201).json({ id: insertId });
});

app.put('/me/collections/:id', signedIn, ownCollection, async (req, res) => {
  const changes = {};
  if (req.body.name !== undefined) changes.name = check.text(req.body.name, 'Name', { max: 255, required: true });
  if (req.body.description !== undefined) changes.description = check.text(req.body.description, 'Description', { max: 1000 });
  if (req.body.is_public !== undefined) changes.is_public = check.boolean(req.body.is_public, 'Public');
  const names = Object.keys(changes);
  if (!names.length) throw new HttpError(400, 'There is nothing to change.');
  await query(
    `UPDATE collections SET ${names.map(name => `${name} = ?`).join(', ')} WHERE id = ?`,
    [...Object.values(changes), req.collectionId]
  );
  res.json({ ok: true });
});

app.delete('/me/collections/:id', signedIn, ownCollection, async (req, res) => {
  await query('DELETE FROM collections WHERE id = ?', [req.collectionId]);
  res.json({ ok: true });
});

app.get('/me/collections/:id/books', signedIn, ownCollection, async (req, res) => {
  res.json(await attachBookNames(await query(
    `SELECT b.*, ar.avg_rating, ar.rating_count, ci.added_at, ci.note
     FROM collection_items ci JOIN books b ON b.id = ci.book_id
     LEFT JOIN book_avg_ratings ar ON ar.book_id = b.id
     WHERE ci.collection_id = ? ORDER BY ci.added_at DESC`, [req.collectionId]
  )));
});

app.post('/me/collections/:id/books', signedIn, ownCollection, async (req, res) => {
  const bookId = check.id(req.body.book_id, 'Book ID');
  const note = check.text(req.body.note, 'Note', { max: 1000 });
  const [existing] = await query(
    'SELECT book_id FROM collection_items WHERE collection_id = ? AND book_id = ?', [req.collectionId, bookId]
  );
  if (existing) throw new HttpError(409, 'This book is already in that collection.');
  await query('INSERT INTO collection_items (collection_id, book_id, note) VALUES (?, ?, ?)', [req.collectionId, bookId, note]);
  res.json({ ok: true });
});

app.delete('/me/collections/:id/books/:bookId', signedIn, ownCollection, async (req, res) => {
  const { affectedRows } = await query(
    'DELETE FROM collection_items WHERE collection_id = ? AND book_id = ?', [req.collectionId, check.id(req.params.bookId)]
  );
  found(affectedRows, 'That book isn’t in this collection.');
  res.json({ ok: true });
});

// ---------------------------------------------------------------------------
// Health, unknown addresses and errors
// ---------------------------------------------------------------------------
app.get('/health/db', async (req, res) => {
  await query('SELECT 1');
  res.json({ ok: true });
});

app.use(() => { throw new HttpError(404, 'There is nothing at this address.'); });

/** Database errors that come from what someone typed, not from a fault. */
function databaseProblem(error) {
  if (error.code === 'ER_DUP_ENTRY') {
    const key = String(error.sqlMessage).split("for key '").pop();
    if (key.includes('username')) return 'That username is taken.';
    if (key.includes('email')) return 'That email address can’t be used.';
    if (key.includes('isbn_13')) return 'Another book has that ISBN-13.';
    return 'That is already saved.';
  }
  return error.code === 'ER_NO_REFERENCED_ROW_2' ? 'One of those items doesn’t exist. Check the IDs.' : null;
}

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error instanceof HttpError) return res.status(error.status).json({ error: error.message });
  const problem = databaseProblem(error);
  if (problem) return res.status(409).json({ error: problem });
  if (error.status >= 400 && error.status < 500) return res.status(error.status).json({ error: 'That request isn’t valid.' });
  console.error(`${req.method} ${req.path} failed:`, error);
  res.status(500).json({ error: 'Something went wrong on our side. Try again.' });
});

getPool(); // Stops here, with an explanation, when the database settings are missing.

const port = Number(process.env.PORT) || 3000;
// Only this computer can reach Libly until it runs in production.
const host = process.env.HOST || (production ? '0.0.0.0' : '127.0.0.1');
app.listen(port, host, () => console.log(`Libly is running at http://${host === '0.0.0.0' ? 'localhost' : host}:${port}`));
