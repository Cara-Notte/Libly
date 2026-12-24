<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/logo-dark.svg">
    <img alt="Libly" src="docs/screenshots/logo-light.svg" height="64">
  </picture>
</h1>

Libly is a lending library on the web. Readers browse the shelf, borrow books, review them and sort them into collections. Librarians look after the catalog, and admins look after the accounts.

**[Open the live site](https://cara-notte.github.io/Libly/)**

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/home-dark.png">
  <img alt="The Libly homepage: every book on a wooden shelf, spine out, with a cat and a lamp on top" src="docs/screenshots/home.png">
</picture>

## Try it

The live site has three accounts. Pick one on the sign-in page and its password is filled in for you.

| Account | Role | What it can do |
| --- | --- | --- |
| nadia | Member | Borrow, rate, review and collect books |
| ratih | Librarian | The same, plus manage books, authors, genres and copies, and remove reviews |
| cara | Admin | The same, plus manage accounts |

Loans, favorites, collections and reviews are already in place. Your changes stay in your browser tab, and closing it brings everything back to the start.

## Features

- **Catalog:** 90 books, shown as covers, a shelf or a list, with search by title, author or genre.
- **Loans:** borrow for 7 to 30 days and extend up to 60 in total. Late books cost Rp 2.000 for the first day and Rp 1.000 for each day after.
- **Reading life:** ratings, reviews, favorites and personal collections.
- **Staff pages:** a librarian desk for the catalog, and an admin page for accounts.
- **Light and dark mode:** follows your device, or switches with the lamp on the homepage.
- **Any screen:** laid out for phones, tablets and computers.

## Screenshots

<table>
  <tr>
    <td width="50%"><img alt="Books page with a grid of covers" src="docs/screenshots/books.png"><br>Books</td>
    <td width="50%"><img alt="Book page with details and a Borrow button" src="docs/screenshots/book.png"><br>Book details</td>
  </tr>
  <tr>
    <td width="50%"><img alt="Favorites and collections" src="docs/screenshots/my-library.png"><br>My library</td>
    <td width="50%"><img alt="Current loans with their due dates" src="docs/screenshots/loans.png"><br>Loans</td>
  </tr>
  <tr>
    <td width="50%"><img alt="Librarian desk with a table of books" src="docs/screenshots/librarian.png"><br>Librarian desk</td>
    <td width="50%"><img alt="Admin page with books, reviews and members" src="docs/screenshots/admin.png"><br>Admin</td>
  </tr>
</table>

## Built with

- **Pages:** HTML, CSS and JavaScript, with no framework
- **Server:** Node.js and Express 5
- **Database:** MySQL or MariaDB

The live site runs without a server. It uses the same pages, and a small script in the browser answers in place of the server.

| Folder | Contents |
| --- | --- |
| `Libly/` | The server, with the pages in `Libly/public/` |
| `demo/` | What the live site uses in place of the server and database |
| `docs/` | The built live site, which GitHub Pages serves |
| `libly_library.sql` | The database tables and the catalog |

## Run it yourself

You need Node.js 20 or later, and MySQL or MariaDB.

1. Get the code:

   ```bash
   git clone https://github.com/Cara-Notte/Libly.git
   cd Libly
   npm install
   ```

2. Create an empty database and load the catalog into it. The file contains no accounts.

   ```bash
   mysql -u <user> -p <database> < libly_library.sql
   ```

3. Copy the settings file, then fill in your database login and a random `JWT_SECRET`:

   ```bash
   cp Libly/.env.example Libly/.env
   ```

4. Create your admin account and start the server:

   ```bash
   npm run create-admin
   npm start
   ```

Libly is now at `http://localhost:3000`. While developing, `npm run dev` restarts the server whenever a file changes.

### Updating the live site

After changing anything in `Libly/public/`, `Libly/validate.js` or `demo/`, rebuild `docs/` and push it:

```bash
npm run build:pages
```

### Hosting the full app

- Set `NODE_ENV=production`. Libly then needs a `JWT_SECRET` of at least 32 characters, and sessions only work over HTTPS.
- Set `TRUST_PROXY` to the number of proxies in front of Libly, which is `1` on most hosts.
- Give Libly its own database user, with access to its own database only.

## Security

These apply to the full app. The live site has no server or shared data, so its passwords are public on purpose.

- Passwords are hashed with bcrypt, and common ones are refused.
- Sessions live in a cookie that page scripts can't read. Changing a password or deactivating an account ends its sessions at once.
- The server checks the account's role on every request that needs one.
- Repeated failed sign-ins are slowed down.
- Sign-ins, password changes and staff changes are recorded in an audit log.

Please report security problems to libly.support@gmail.com instead of opening a public issue.

## Credits

Designed and built by [Cara Notte](https://github.com/Cara-Notte). Book covers belong to their publishers.
