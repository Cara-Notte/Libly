/* Shared building blocks: requests, covers, spines, shelves, dialogs, notices. */

// ---------------------------------------------------------------------------
// Session and requests
// ---------------------------------------------------------------------------
// The session itself is a cookie that scripts can't read. This only remembers
// who is signed in, to draw the page. The server checks every request itself.
const session = {
    get username() { return sessionStorage.getItem('currentUser'); },
    get role() { return sessionStorage.getItem('currentUserRole'); },
    get userId() { return Number(sessionStorage.getItem('currentUserId')) || null; },
    get signedIn() { return !!this.username; },
    save({ user }) {
        sessionStorage.setItem('currentUser', user.username);
        sessionStorage.setItem('currentUserRole', user.role);
        sessionStorage.setItem('currentUserId', user.id);
    },
    clear() {
        ['currentUser', 'currentUserRole', 'currentUserId']
            .forEach(key => sessionStorage.removeItem(key));
    }
};

// Older versions kept the session where any script could read it.
if (sessionStorage.getItem('authToken')) {
    sessionStorage.removeItem('authToken');
    session.clear();
}

/** Send the visitor to the sign-in page unless they are signed in. */
function requireSignIn() {
    if (session.signedIn) return true;
    const here = location.pathname.split('/').pop() + location.search;
    location.replace(`login.html?next=${encodeURIComponent(here)}`);
    return false;
}

async function api(path, { method = 'GET', body } = {}) {
    const headers = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';

    let response;
    try {
        response = await fetch(path, {
            method,
            headers,
            body: body === undefined ? undefined : JSON.stringify(body)
        });
    } catch (_) {
        throw new Error('Libly can’t be reached. Check your connection and try again.');
    }

    const data = await response.json().catch(() => null);
    if (!response.ok) {
        const error = new Error(data?.error || data?.message || 'That didn’t work. Try again.');
        error.status = response.status;
        if (response.status === 401 && session.signedIn) {
            session.clear();
            requireSignIn();
        }
        throw error;
    }
    return data;
}

// ---------------------------------------------------------------------------
// Text helpers
// ---------------------------------------------------------------------------
function esc(value) {
    return String(value ?? '').replace(/[&<>'"]/g, c => (
        { '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[c]
    ));
}

function plural(count, one, many = `${one}s`) {
    return `${Number(count).toLocaleString('en-GB')} ${count === 1 ? one : many}`;
}

function formatDate(value, options = { day: 'numeric', month: 'long', year: 'numeric' }) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? 'Unknown' : date.toLocaleDateString('en-GB', options);
}

function yearOf(value) {
    const year = value ? new Date(value).getFullYear() : NaN;
    return year > 0 ? year : null;
}

function rupiah(amount) {
    return `Rp ${Number(amount).toLocaleString('id-ID')}`;
}

function daysFromToday(value) {
    const midnight = date => new Date(date.getFullYear(), date.getMonth(), date.getDate());
    return Math.round((midnight(new Date(value)) - midnight(new Date())) / 86400000);
}

function addDays(value, days) {
    const date = new Date(value);
    date.setDate(date.getDate() + days);
    return date;
}

// ---------------------------------------------------------------------------
// Ratings
// ---------------------------------------------------------------------------
const STAR_PATH = 'M10 1.5l2.6 5.5 6 .8-4.4 4.2 1.1 6L10 15.1 4.7 18l1.1-6-4.4-4.2 6-.8z';

function starsHTML(rating) {
    const full = Math.round(Number(rating) || 0);
    const stars = [1, 2, 3, 4, 5].map(n =>
        `<svg viewBox="0 0 20 20" class="${n <= full ? 'on' : ''}"><path d="${STAR_PATH}"/></svg>`
    ).join('');
    return `<span class="stars" role="img" aria-label="${full} out of 5">${stars}</span>`;
}

function ratingHTML(book) {
    const count = Number(book.rating_count) || 0;
    if (!count) return '<span class="rating none">Not rated yet</span>';
    const average = Number(book.avg_rating ?? book.average_rating).toFixed(1);
    return `<span class="rating">${starsHTML(average)}<span>${average} from ${plural(count, 'rating')}</span></span>`;
}

// ---------------------------------------------------------------------------
// Binding cloth: every genre has a colour, used for spines and plain covers
// ---------------------------------------------------------------------------
// Listed from most to least specific. A book is shelved under the first match.
// Each has its cloth, title colour, two accents and jacket drawing (see art.js).
const GENRES = [
    ['True Crime', '#b5461c', '#ffffff', '#ffd9a0', '#2b0a05', 'fingerprint'],
    ['Crime', '#5f6424', '#ffffff', '#c9cf5a', '#f47a3a', 'fingerprint'],
    ['Mystery', '#5a3788', '#f6e6ff', '#f9bf3b', '#ee86a6', 'keyhole'],
    ['Thriller', '#18223f', '#f9bf3b', '#ffe9b8', '#e3342f', 'city'],
    ['Horror', '#a5121c', '#ffffff', '#f9bf3b', '#23050a', 'teeth'],
    ['Dystopian', '#48525d', '#ffe08a', '#e3542f', '#5f6c79', 'eye'],
    ['Science Fiction', '#2447b5', '#ffffff', '#f47a3a', '#8fe0d0', 'planet'],
    ['Fantasy', '#1e5e4b', '#f6ebcb', '#f9bf3b', '#2f7d5b', 'mountains'],
    ['Romance', '#ee86a6', '#4a0f26', '#c8102e', '#ffe08a', 'flowers'],
    ['Young Adult', '#f47a3a', '#3b0a16', '#ffe08a', '#ee86a6', 'burst'],
    ['Historical Fiction', '#d08f22', '#2e1600', '#ffe3a6', '#c8421a', 'arches'],
    ['Literary Fiction', '#7d1631', '#fbdfcf', '#d65a6f', '#f9a53b', 'waves'],
    ['Biography', '#bcc836', '#2c2f05', '#0d7181', '#f47a3a', 'portrait'],
    ['Memoir', '#f0dda8', '#4a0f26', '#ee86a6', '#0d7181', 'doorways'],
    ['Nonfiction', '#0d7181', '#ffffff', '#f9bf3b', '#ee86a6', 'blocks']
].map(([name, cloth, ink, a, b, art]) => ({ name, cloth, ink, a, b, art }));
const UNSORTED = { name: 'Unsorted', cloth: '#b9d3e8', ink: '#4a0f26', a: '#2f86c9', b: '#f9bf3b', art: 'pebbles' };

function shelfMark(book) {
    const names = String(book.genres || '').split(', ');
    return GENRES.find(genre => names.includes(genre.name))
        || (names[0] ? { ...UNSORTED, name: names[0] } : UNSORTED);
}

function clothStyle(book) {
    const { cloth, ink } = shelfMark(book);
    return `--cloth:${cloth};--cloth-ink:${ink}`;
}

/**
 * The largest type, in hundredths of the cover's width, at which a title keeps
 * its words whole and stays clear of the drawing below it.
 */
function titleSize(title) {
    const words = title.split(/\s+/);
    for (let size = 17; size > 8; size -= 0.5) {
        const perLine = 80 / (size * 0.8);
        let lines = 1;
        let used = 0;
        for (const word of words) {
            if (used && used + word.length + 1 > perLine) { lines += 1; used = 0; }
            used += word.length + (used ? 1 : 0);
        }
        if (Math.max(...words.map(word => word.length)) <= perLine && lines * size <= 43) return size;
    }
    return 8;
}

/**
 * A book cover. A jacket is always drawn in the genre's colours, and the
 * cover image sits over it, so a missing or broken image still leaves a book.
 */
function coverHTML(book, { eager = false } = {}) {
    const title = book.title || '';
    const size = titleSize(title);
    const url = /^(https?:\/\/|covers\/\d+\.webp$)/i.test(book.cover_url || '') ? book.cover_url : null;
    return `
        <span class="cover" style="${clothStyle(book)}">
            ${jacketArtHTML(shelfMark(book), book.book_id ?? book.id)}
            <span class="cover-type" aria-hidden="true">
                <span class="cover-title" style="font-size:${size.toFixed(1)}cqw">${esc(title)}</span>
                <span class="cover-author">${esc(book.authors)}</span>
            </span>
            ${url ? `<img src="${esc(url)}" alt="" ${eager ? '' : 'loading="lazy"'} referrerpolicy="no-referrer">` : ''}
        </span>`;
}

// Image errors don't bubble, so listen while the event travels down.
document.addEventListener('error', event => {
    if (event.target.matches?.('.cover img')) event.target.remove();
}, true);

function bookHref(book) {
    return `book.html?id=${encodeURIComponent(book.book_id ?? book.id)}`;
}

/** A cover with its title and author, for grids. `extra` is trusted HTML. */
function bookTileHTML(book, extra = '') {
    return `
        <li class="tile">
            <a href="${bookHref(book)}">
                ${coverHTML(book)}
                <span class="tile-title">${esc(book.title)}</span>
            </a>
            <span class="tile-author">${esc(book.authors || 'Unknown author')}</span>
            ${ratingHTML(book)}
            ${extra}
        </li>`;
}

// ---------------------------------------------------------------------------
// Shelves: spines as thick as the book is long
// ---------------------------------------------------------------------------
function shelve(books) {
    const order = book => {
        const index = GENRES.findIndex(({ name }) => name === shelfMark(book).name);
        return index === -1 ? GENRES.length : index;
    };
    return [...books].sort((a, b) => order(a) - order(b) || a.title.localeCompare(b.title));
}

function spineWidth(book, scale) {
    const pages = Number(book.page_count) || 280;
    return Math.round(Math.min(76, Math.max(21, 11 + pages * 0.053)) * scale);
}

/**
 * Stand books on as many shelves as the container's width needs.
 *
 * @param {HTMLElement} container
 * @param {object[]} books
 * @param {{ onPick?: Function, labels?: boolean, objects?: boolean, maxRows?: number, scale?: number }} options
 *   onPick receives the book whenever a spine is pointed at or focused.
 */
function renderShelf(container, books, options = {}) {
    const { onPick, labels = false, objects = false, maxRows = Infinity, scale = 1 } = options;
    const byId = new Map(books.map(book => [String(book.id), book]));
    let outer = 0;
    let width = 0;
    let picked = null;

    function pick(spine) {
        if (!spine || spine === picked) return;
        picked?.classList.remove('out');
        container.querySelector('[tabindex="0"]')?.setAttribute('tabindex', '-1');
        picked = spine;
        spine.classList.add('out');
        spine.setAttribute('tabindex', '0');
        onPick?.(byId.get(spine.dataset.id));
    }

    /** Deal the books onto shelves, with an object on each of the first `limit` shelves. */
    function arrange(limit) {
        const rows = [[]];
        const names = ['tin', 'plant', 'radio', 'globe', 'coffee'];
        const placed = [];
        let used = 0;
        for (const book of books) {
            const size = spineWidth(book, scale) + 2;
            const row = rows.length - 1;
            // One object per shelf, in the first gap between genres past the middle.
            const gap = objects && row < limit && !placed[row] && used > width * (row % 2 ? 0.2 : 0.55)
                && rows[row].length && shelfMark(rows[row].at(-1)).name !== shelfMark(book).name;
            const object = names[row % names.length];
            if (gap && used + size + OBJECTS[object][0] * scale + 14 < width) {
                placed[row] = { name: object, before: book.id };
                used += OBJECTS[object][0] * scale + 14;
            }
            if (used + size > width) {
                if (rows.length === maxRows) break;
                rows.push([]);
                used = 0;
            }
            rows.at(-1).push(book);
            used += size;
        }
        return { rows, placed, used };
    }

    function layout() {
        const styles = getComputedStyle(container);
        outer = container.clientWidth - parseFloat(styles.paddingLeft) - parseFloat(styles.paddingRight);
        // --frame is the width of the bookcase's own sides, where it has them.
        width = outer - (parseFloat(styles.getPropertyValue('--frame')) || 0);
        if (width <= 0) return;
        let { rows, placed, used } = arrange(Infinity);
        // An object too many can push a book or two onto a shelf of their own.
        for (let limit = placed.length - 1; objects && limit > 0 && used < width / 3; limit--) {
            const tighter = arrange(limit);
            if (tighter.rows.length < rows.length) ({ rows, placed, used } = tighter);
        }
        const shown = rows.reduce((sum, row) => sum + row.length, 0);
        const pickedId = picked?.dataset.id;
        const flat = objects && shown === books.length ? layFlat(rows.at(-1), width - used) : [];

        container.innerHTML = rows.map((row, i) => {
            const partial = i === rows.length - 1 && shown === books.length;
            const lying = partial ? flat : [];
            return `
                <div class="shelf-row${partial ? ' partial' : ''}">
                    <div class="spines">${row.filter(book => !lying.includes(book)).map(book =>
                        (placed[i]?.before === book.id ? objectHTML(placed[i].name) : '') + spineHTML(book)).join('')}${
                        lying.length ? `<div class="flat">${lying.map(spineHTML).join('')}</div>` : ''}</div>
                    <div class="board">${labels ? labelsHTML(row) : ''}</div>
                </div>`;
        }).join('');
        fitTitles(container);
        if (labels) placeLabels(container);

        picked = null;
        const first = container.querySelector(pickedId ? `.spine[data-id="${pickedId}"]` : '.spine');
        first?.setAttribute('tabindex', '0');
        if (pickedId && first) { picked = first; first.classList.add('out'); }
    }

    /** The last few books of a shelf with room to spare lie in a stack, the tallest at the bottom. */
    function layFlat(row, room) {
        const rowHeight = parseFloat(getComputedStyle(container).getPropertyValue('--row'));
        const stack = [];
        let thickness = 0;
        for (const book of [...row].reverse()) {
            const size = spineWidth(book, scale);
            if (stack.length === 5 || thickness + size > rowHeight * 0.72) break;
            stack.push(book);
            thickness += size;
        }
        const fits = stack.length > 2 && stack.length < row.length - 2 && room + thickness > rowHeight + 24;
        return fits ? stack.sort((a, b) => spineHeight(a) - spineHeight(b)) : [];
    }

    function spineHeight(book) {
        return 80 + ((Number(book.id) * 2654435761) >>> 0) % 21;
    }

    function spineHTML(book) {
        const seed = (Number(book.id) * 2654435761) >>> 0;
        const height = spineHeight(book);
        const shade = (seed >>> 8) % 3;
        const finish = (seed >>> 12) % 4;
        return `<a class="spine shade-${shade} finish-${finish}" tabindex="-1" data-id="${book.id}"
            href="${bookHref(book)}" aria-label="${esc(book.title)}${book.authors ? ` by ${esc(book.authors)}` : ''}"
            style="${clothStyle(book)};--w:${spineWidth(book, scale)}px;--h:${height}%"><span>${esc(book.title)}</span></a>`;
    }

    function labelsHTML(row) {
        const names = [...new Set(row.map(book => shelfMark(book).name))];
        return names.map(name => {
            const ids = row.filter(book => shelfMark(book).name === name).map(book => book.id);
            return `<a class="shelf-label" data-from="${ids[0]}" data-to="${ids.at(-1)}"
                href="books.html?genre=${encodeURIComponent(name)}">${esc(name)}</a>`;
        }).join('');
    }

    container.onpointerover = event => {
        if (event.pointerType === 'mouse') pick(event.target.closest('.spine'));
    };
    container.onfocusin = event => {
        if (event.target.matches('.spine:focus-visible')) pick(event.target);
    };
    // By touch, the first tap pulls a book out and the second one opens it.
    let touch = false;
    container.onpointerdown = event => { touch = event.pointerType !== 'mouse'; };
    container.onclick = event => {
        const spine = event.target.closest('.spine');
        if (spine && touch && onPick && spine !== picked) {
            event.preventDefault();
            pick(spine);
        }
    };
    container.onkeydown = event => {
        const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
        if (!step || !event.target.matches('.spine')) return;
        const spines = [...container.querySelectorAll('.spine')];
        const next = spines[spines.indexOf(event.target) + step];
        if (next) {
            event.preventDefault();
            next.focus();
            pick(next);
        }
    };

    container._shelfResize?.disconnect();
    container._shelfResize = new ResizeObserver(() => {
        const styles = getComputedStyle(container);
        const now = container.clientWidth - parseFloat(styles.paddingLeft) - parseFloat(styles.paddingRight);
        if (Math.abs(now - outer) > 1) layout();
    });
    container._shelfResize.observe(container);
    layout();
    document.fonts?.ready.then(() => { fitTitles(container); if (labels) placeLabels(container); });

    return { pick: id => pick(container.querySelector(`.spine[data-id="${id}"]`)) };
}

/** Widen or condense each title so that it fills its spine. */
function fitTitles(container) {
    const titles = [...container.querySelectorAll('.spine > span')];
    titles.forEach(title => { title.style.fontStretch = '100%'; title.style.fontSize = ''; });
    const lengthOf = title => (title.closest('.flat') ? title.offsetWidth : title.scrollHeight);
    const measured = titles.map(title => ({
        title,
        room: title.parentElement[title.closest('.flat') ? 'clientWidth' : 'clientHeight'] - 30,
        length: lengthOf(title)
    }));
    measured.forEach(item => {
        item.stretch = Math.min(150, Math.max(50, 100 * item.room / item.length));
        item.title.style.fontStretch = `${item.stretch.toFixed(0)}%`;
    });
    const second = measured.map(item => lengthOf(item.title));
    measured.forEach((item, i) => {
        if (second[i] <= item.room) return;
        const size = parseFloat(getComputedStyle(item.title).fontSize);
        item.title.style.fontSize = `${Math.max(9, size * item.room / second[i]).toFixed(1)}px`;
    });
}

/** Put genre names on the shelf edge under their books, where they fit. */
function placeLabels(container) {
    let shelf = null;
    let end = 0;
    container.querySelectorAll('.shelf-label').forEach(label => {
        if (label.parentElement !== shelf) { shelf = label.parentElement; end = 0; }
        const from = container.querySelector(`.spine[data-id="${label.dataset.from}"]`);
        const to = container.querySelector(`.spine[data-id="${label.dataset.to}"]`);
        const run = to.offsetLeft + to.offsetWidth - from.offsetLeft;
        label.hidden = false;
        label.style.left = `${from.offsetLeft}px`;
        // Genres that share a stack start at the same place, so only the first one is named.
        label.hidden = label.offsetWidth > run || from.offsetLeft < end;
        if (!label.hidden) end = from.offsetLeft + label.offsetWidth;
    });
}

// ---------------------------------------------------------------------------
// Notices and dialogs
// ---------------------------------------------------------------------------
function notify(message, type = 'success') {
    let region = document.getElementById('notices');
    if (!region) {
        region = document.createElement('div');
        region.id = 'notices';
        region.setAttribute('role', 'status');
        region.popover = 'manual';
        document.body.append(region);
    }
    const notice = document.createElement('p');
    notice.className = `notice ${type}`;
    notice.textContent = message;
    region.append(notice);
    // Reopening puts the region above any dialog that opened after it.
    if (region.matches(':popover-open')) region.hidePopover();
    region.showPopover();
    setTimeout(() => {
        notice.remove();
        if (!region.children.length && region.matches(':popover-open')) region.hidePopover();
    }, 5000);
}

/** Open a modal dialog. `body` is trusted HTML. It is removed once closed. */
function openDialog(title, body, className = '') {
    const dialog = document.createElement('dialog');
    dialog.className = `dialog ${className}`;
    dialog.setAttribute('aria-labelledby', 'dialogTitle');
    dialog.innerHTML = `
        <header class="dialog-head">
            <h2 id="dialogTitle">${esc(title)}</h2>
            <button type="button" class="icon-btn" data-close aria-label="Close">
                <svg viewBox="0 0 20 20"><path d="M4 4l12 12M16 4L4 16"/></svg>
            </button>
        </header>
        ${body}`;
    dialog.addEventListener('click', event => {
        if (event.target === dialog || event.target.closest('[data-close]')) dialog.close();
    });
    dialog.addEventListener('close', () => dialog.remove());
    document.body.append(dialog);
    dialog.showModal();
    return dialog;
}

/** Ask before doing something that can't be undone. Resolves to true or false. */
function confirmAction({ title, message, action, cancel = 'Cancel', danger = true }) {
    return new Promise(resolve => {
        const dialog = openDialog(title, `
            <p>${esc(message)}</p>
            <div class="actions">
                <button type="button" class="btn ${danger ? 'danger' : ''}" data-confirm>${esc(action)}</button>
                <button type="button" class="btn quiet" data-close autofocus>${esc(cancel)}</button>
            </div>`, 'small');
        let confirmed = false;
        dialog.querySelector('[data-confirm]').onclick = () => { confirmed = true; dialog.close(); };
        dialog.addEventListener('close', () => resolve(confirmed));
    });
}

/** Run a form's request with its button disabled, and report any failure. */
async function submitting(form, task) {
    const button = form.querySelector('[type="submit"]');
    button.disabled = true;
    try {
        await task();
    } catch (error) {
        notify(error.message, 'error');
    } finally {
        button.disabled = false;
    }
}

function emptyHTML(title, text, action = '') {
    return `<div class="empty"><h3>${esc(title)}</h3><p>${esc(text)}</p>${action}</div>`;
}

/** Show a failed load in place, with a button that tries it again. */
function showFailure(container, error, retry) {
    container.innerHTML = emptyHTML('This didn’t load', error.message,
        '<button type="button" class="btn quiet">Try again</button>');
    container.querySelector('button').onclick = retry;
}

// ---------------------------------------------------------------------------
// The date-due slip
// ---------------------------------------------------------------------------
function stampHTML(value, className = '') {
    return `<time class="stamp ${className}" datetime="${new Date(value).toISOString()}">${
        formatDate(value, { day: '2-digit', month: 'short', year: 'numeric' })}</time>`;
}

const LOAN_LENGTHS = [7, 14, 21, 30];

function loanLengthHTML(name, chosen = 14) {
    return `
        <fieldset class="choices">
            <legend>Keep it for</legend>
            ${LOAN_LENGTHS.map(days => `
                <label><input type="radio" name="${name}" value="${days}" ${days === chosen ? 'checked' : ''}>
                <span>${days} days</span></label>`).join('')}
        </fieldset>`;
}

/** Borrow one known book. Calls `done` after the loan is made. */
function openBorrowDialog(book, done) {
    const dialog = openDialog('Borrow this book', `
        <form>
            <div class="dialog-book">
                ${coverHTML(book)}
                <p><strong>${esc(book.title)}</strong><br>${esc(book.authors)}</p>
            </div>
            ${loanLengthHTML('days')}
            <p class="slip-line"><span>Due back</span><span data-due></span></p>
            <div class="actions">
                <button type="submit" class="btn">Borrow</button>
                <button type="button" class="btn quiet" data-close>Cancel</button>
            </div>
        </form>`);
    const form = dialog.querySelector('form');
    const days = () => Number(new FormData(form).get('days'));
    const update = () => {
        form.querySelector('[data-due]').innerHTML = stampHTML(addDays(new Date(), days()), 'fresh');
    };
    form.addEventListener('change', update);
    update();
    form.addEventListener('submit', event => {
        event.preventDefault();
        submitting(form, async () => {
            const loan = await api('/me/loans', {
                method: 'POST',
                body: { book_id: Number(book.id), duration_days: days() }
            });
            dialog.close();
            notify(`Borrowed. ${book.title} is due back on ${formatDate(loan.due_date)}.`);
            done?.();
        });
    });
}

// ---------------------------------------------------------------------------
// Collections
// ---------------------------------------------------------------------------
async function openCollectionPicker(book, done) {
    let collections;
    try {
        collections = await api('/me/collections');
    } catch (error) {
        notify(error.message, 'error');
        return;
    }
    const dialog = openDialog('Add to a collection', `
        <form>
            <p>${esc(book.title)}</p>
            <label class="field">Collection
                <select name="collection">
                    ${collections.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}
                    <option value="new">New collection</option>
                </select>
            </label>
            <label class="field" data-new>Name of the new collection
                <input name="name" maxlength="255">
            </label>
            <label class="field">Note (optional)
                <textarea name="note" rows="2"></textarea>
            </label>
            <div class="actions">
                <button type="submit" class="btn">Add to collection</button>
                <button type="button" class="btn quiet" data-close>Cancel</button>
            </div>
        </form>`);
    const form = dialog.querySelector('form');
    const update = () => {
        const isNew = form.collection.value === 'new';
        form.querySelector('[data-new]').hidden = !isNew;
        form.elements.name.required = isNew;
    };
    form.collection.addEventListener('change', update);
    update();
    form.addEventListener('submit', event => {
        event.preventDefault();
        submitting(form, async () => {
            let id = form.collection.value;
            if (id === 'new') {
                const name = form.elements.name.value.trim();
                await api('/me/collections', { method: 'POST', body: { name, description: '', is_public: false } });
                const latest = (await api('/me/collections')).filter(c => c.name === name);
                id = Math.max(...latest.map(c => c.id));
            }
            await api(`/me/collections/${id}/books`, {
                method: 'POST',
                body: { book_id: Number(book.id), note: form.note.value.trim() }
            });
            dialog.close();
            notify(`Added ${book.title} to your collection.`);
            done?.();
        });
    });
}

// ---------------------------------------------------------------------------
// Reviews
// ---------------------------------------------------------------------------
function reviewHTML(review, { withBook = true } = {}) {
    const canDelete = session.signedIn
        && (review.user_id === session.userId || ['admin', 'librarian'].includes(session.role));
    const book = { ...review, id: review.book_id, title: review.book_title };
    return `
        <li class="review${withBook ? '' : ' no-book'}" style="${withBook ? clothStyle(book) : ''}">
            ${withBook ? `<a class="review-cover" href="${bookHref(book)}" tabindex="-1" aria-hidden="true">${coverHTML(book)}</a>` : ''}
            <div>
                <blockquote>${esc(review.review)}</blockquote>
                ${starsHTML(review.rating)}
                <p class="review-by">${esc(review.username)}${withBook
                    ? ` on <a href="${bookHref(book)}">${esc(book.title)}</a>` : ''}, ${formatDate(review.created_at)}</p>
                ${canDelete ? `<button type="button" class="text-btn danger" data-delete-review="${review.id}">Delete review</button>` : ''}
            </div>
        </li>`;
}

/** Make the delete buttons inside a list of reviews work. */
function handleReviewDeletes(container, done) {
    container.addEventListener('click', async event => {
        const button = event.target.closest('[data-delete-review]');
        if (!button) return;
        const sure = await confirmAction({
            title: 'Delete this review?',
            message: 'The review and its star rating will be removed for good.',
            action: 'Delete review'
        });
        if (!sure) return;
        try {
            await api(`/reviews/${button.dataset.deleteReview}`, { method: 'DELETE' });
            notify('Review deleted.');
            done();
        } catch (error) {
            notify(error.message, 'error');
        }
    });
}

// ---------------------------------------------------------------------------
// Loans
// ---------------------------------------------------------------------------
function dueText(loan) {
    const days = daysFromToday(loan.due_at);
    if (days < 0) {
        const fee = Number(loan.current_late_fee);
        return `${plural(-days, 'day')} overdue${fee ? `. Late fee so far: ${rupiah(fee)}` : ''}`;
    }
    if (days === 0) return 'Due today';
    if (days === 1) return 'Due tomorrow';
    return `${days} days left`;
}

function loanHTML(loan) {
    const overdue = new Date(loan.due_at) < new Date();
    return `
        <li class="loan" style="${clothStyle(loan)}">
            <a href="${bookHref(loan)}" tabindex="-1" aria-hidden="true">${coverHTML(loan)}</a>
            <div class="loan-book">
                <h3><a href="${bookHref(loan)}">${esc(loan.title)}</a></h3>
                <p>${esc(loan.authors)}</p>
                <p class="loan-facts">Borrowed ${formatDate(loan.borrowed_at)}<br>Copy ${esc(loan.barcode)}</p>
            </div>
            <div class="loan-due${overdue ? ' overdue' : ''}">
                <span>Due back</span>
                ${stampHTML(loan.due_at)}
                <p>${dueText(loan)}</p>
            </div>
            <div class="actions">
                <button type="button" class="btn" data-return="${loan.id}">Return</button>
                ${overdue ? '' : `<button type="button" class="btn quiet" data-extend="${loan.id}">Extend</button>`}
            </div>
        </li>`;
}

/** Make the return and extend buttons in a list of loans work. */
function handleLoanActions(container, getLoans, done) {
    container.addEventListener('click', event => {
        const { return: returning, extend: extending } = event.target.dataset;
        const loan = getLoans().find(item => String(item.id) === (returning || extending));
        if (!loan) return;
        if (returning) returnLoan(loan, done);
        else openExtendDialog(loan, done);
    });
}

async function returnLoan(loan, done) {
    const fee = Number(loan.current_late_fee);
    const sure = await confirmAction({
        title: 'Return this book?',
        message: fee ? `${loan.title} is late. A fee of ${rupiah(fee)} will be charged.` : loan.title,
        action: 'Return',
        cancel: 'Keep it',
        danger: false
    });
    if (!sure) return;
    try {
        const result = await api(`/me/loans/${loan.id}/return`, { method: 'POST' });
        notify(`Returned. ${result.late_fee ? `Late fee: ${rupiah(result.late_fee)}.` : 'Thanks for bringing it back on time.'}`);
        done();
    } catch (error) {
        notify(error.message, 'error');
    }
}

function openExtendDialog(loan, done) {
    const dialog = openDialog('Extend this loan', `
        <form>
            <p>${esc(loan.title)}</p>
            <fieldset class="choices">
                <legend>Keep it for another</legend>
                ${[1, 3, 5, 7].map(days => `
                    <label><input type="radio" name="days" value="${days}" ${days === 7 ? 'checked' : ''}>
                    <span>${plural(days, 'day')}</span></label>`).join('')}
            </fieldset>
            <p class="slip-line"><span>Due now</span>${stampHTML(loan.due_at, 'plain')}</p>
            <p class="slip-line"><span>New due date</span><span data-due></span></p>
            <div class="actions">
                <button type="submit" class="btn">Extend</button>
                <button type="button" class="btn quiet" data-close>Cancel</button>
            </div>
        </form>`);
    const form = dialog.querySelector('form');
    const days = () => Number(new FormData(form).get('days'));
    const update = () => {
        form.querySelector('[data-due]').innerHTML = stampHTML(addDays(loan.due_at, days()), 'fresh');
    };
    form.addEventListener('change', update);
    update();
    form.addEventListener('submit', event => {
        event.preventDefault();
        submitting(form, async () => {
            const result = await api(`/me/loans/${loan.id}/extend`, { method: 'POST', body: { days: days() } });
            dialog.close();
            notify(`Extended. Now due back on ${formatDate(result.new_due_date)}.`);
            done();
        });
    });
}

// ---------------------------------------------------------------------------
// Tabs
// ---------------------------------------------------------------------------
function setUpTabs(tablist) {
    const tabs = [...tablist.querySelectorAll('[role="tab"]')];
    const select = (tab, focus) => {
        tabs.forEach(item => {
            const on = item === tab;
            item.setAttribute('aria-selected', on);
            item.tabIndex = on ? 0 : -1;
            document.getElementById(item.getAttribute('aria-controls')).hidden = !on;
        });
        if (focus) tab.focus();
    };
    tabs.forEach((tab, i) => {
        tab.addEventListener('click', () => select(tab));
        tab.addEventListener('keydown', event => {
            const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
            if (step) select(tabs[(i + step + tabs.length) % tabs.length], true);
        });
    });
}
