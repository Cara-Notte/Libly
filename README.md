# 📚 Libly

![Node.js](https://img.shields.io/badge/node-%3E%3D20-339933?logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/express-5.x-000000?logo=express&logoColor=white)
![MySQL](https://img.shields.io/badge/database-MySQL-4479A1?logo=mysql&logoColor=white)

> *Your digital library companion — discover, organize, borrow, and review books in one place.*

**[Open Libly](https://cara-notte.github.io/Libly/)** and sign in as a member, a librarian or an admin. The passwords are already filled in.

## 🌟 Highlights

- Full-stack library system with authentication, role-based access, and MySQL-backed data.
- Book discovery features including search, top-rated books, and most-favorited books.
- Personal reader tools: ratings, reviews, favorites, custom collections, and borrowing history.
- Dedicated role dashboards for member, librarian, and admin workflows.
- Late-fee support for overdue returns (`Rp. 2000` first day + `Rp. 1000` per additional day).
- Light and dark mode: follows your device, or switch it in the header or with the homepage lamp

## ℹ️ Overview

Libly is a web-based library management system built with **Node.js + Express** on the backend and a **vanilla HTML/CSS/JavaScript** frontend. It is designed to make library experiences more interactive: users can browse books, leave ratings and reviews, borrow and return books, build personal collections, and manage account settings.

On the backend, Libly provides REST-style endpoints for users, books, reviews, loans, collections, recommendations, and profile/account management. Sessions are signed tokens in protected cookies, and role checks are used to separate permissions for members, librarians, and admins.

### ✍️ Author

Designed and built by [Cara Notte](https://github.com/Cara-Notte).

## 🚀 Usage

1. Open [Libly](https://cara-notte.github.io/Libly/) and pick one of the three sign-ins, or create your own account.
2. Browse the catalog, search for books, or open recommendations.
3. Open a book detail page to rate/review, favorite it, or add it to a collection.
4. Borrow books and manage returns/extensions from your loans page.
5. If you are a librarian/admin, use the management panels to maintain books and moderation tasks.

The site on GitHub Pages starts with books on loan, favorites, collections and reviews already in place. Change anything you like: your changes stay in your browser tab, and closing it brings everything back to the start.

| Sign in as | Role | Can |
| --- | --- | --- |
| nadia | Member | Borrow, rate, review and collect books |
| ratih | Librarian | Also add, edit and remove books, authors, genres and copies, and remove reviews |
| cara | Admin | Also manage accounts |

## 📸 Preview Screenshots

**Homepage: every book on the shelf, coloured by genre**

<img width="720" alt="Homepage: every book on the shelf, coloured by genre" src="docs/screenshots/home.png" />

**The same shelf after dark: the lamp is the light switch**

<img width="720" alt="Homepage in dark mode, lit by the lamp on the shelf" src="docs/screenshots/home-dark.png" />

**Books catalog**

<img width="720" alt="Books catalog" src="docs/screenshots/books.png" />

**Book details with rating and review**

<img width="720" alt="Book details with rating and review" src="docs/screenshots/book.png" />

**My library: favorites and collections**

<img width="720" alt="My library: favorites and collections" src="docs/screenshots/my-library.png" />

**Loans**

<img width="720" alt="Loans" src="docs/screenshots/loans.png" />

**Librarian panel (librarian accounts only)**

<img width="720" alt="Librarian panel (librarian accounts only)" src="docs/screenshots/librarian.png" />

**Admin panel (admin accounts only)**

<img width="720" alt="Admin panel (admin accounts only)" src="docs/screenshots/admin.png" />

## ⬇️ Installation

### Prerequisites

- Node.js **20+**
- MySQL / MariaDB server

### Setup

```bash
git clone https://github.com/Cara-Notte/Libly.git
cd Libly
npm install
```

Create your database and import the provided SQL schema/data:

```bash
mysql -u <user> -p <database_name> < libly_library.sql
```

This loads the books, authors, genres and copies. It contains no accounts. The covers are in `Libly/public/covers`, one for each book ID, and belong to their publishers.

Copy the settings file, then fill in your database login and a random `JWT_SECRET`:

```bash
cp Libly/.env.example Libly/.env
```

Create your admin account:

```bash
npm run create-admin
```

Run the server, then open `http://localhost:3000`:

```bash
npm start
```

While developing, `npm run dev` restarts it whenever a file changes.

### GitHub Pages copy

`docs/` holds the version that runs without a server. It uses the same pages as the full app, with `demo/api.js` answering in place of `server.js` and `demo/presets.js` holding the starting loans, favorites and reviews. After changing anything in `Libly/public`, `Libly/validate.js` or `demo`, rebuild it:

```bash
npm run build:pages
```

### Hosting the full app

- Set `NODE_ENV=production`. Libly then refuses to start without a `JWT_SECRET` of at least 32 characters, and sessions only work over HTTPS.
- Set `TRUST_PROXY` to the number of proxies in front of Libly (`1` on most hosts), so that sign-in limits count real visitors.
- Give Libly its own database user, with access to its own database only.

## 🔒 Security

This is how the full app works. The GitHub Pages copy has no server or shared data, so its sign-ins are public on purpose.

- Passwords are hashed with bcrypt, and common passwords are refused.
- Sessions live in a cookie that page scripts can't read. Changing a password, or deactivating an account, ends its sessions at once.
- Every account type is checked on the server for each request.
- Repeated failed sign-ins are slowed down.
- Staff changes, sign-ins and password changes are recorded in the `audit_logs` table.

Found a problem? Write to libly.support@gmail.com rather than opening a public issue.

## 💭 Feedback and Contributing

Feedback, bug reports, and feature requests are welcome.

- Open an Issue in this repository for bugs or feature ideas.
- Start a Discussion if you want to suggest larger improvements or roadmap ideas.
- Pull requests are welcome for fixes, enhancements, and documentation improvements.
