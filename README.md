# 📚 Libly

![Node.js](https://img.shields.io/badge/node-%3E%3D18-339933?logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/express-5.x-000000?logo=express&logoColor=white)
![MySQL](https://img.shields.io/badge/database-MySQL-4479A1?logo=mysql&logoColor=white)

> *Your digital library companion — discover, organize, borrow, and review books in one place.*

## 🌟 Highlights

- Full-stack library system with authentication, role-based access, and MySQL-backed data.
- Book discovery features including search, random picks, top-rated books, and most-favorited books.
- Personal reader tools: ratings, reviews, favorites, custom collections, and borrowing history.
- Dedicated role dashboards for member, librarian, and admin workflows.
- Late-fee support for overdue returns (`Rp. 2000` first day + `Rp. 1000` per additional day).

## ℹ️ Overview

Libly is a web-based library management system built with **Node.js + Express** on the backend and a **vanilla HTML/CSS/JavaScript** frontend. It is designed to make library experiences more interactive: users can browse books, leave ratings and reviews, borrow and return books, build personal collections, and manage account settings.

On the backend, Libly provides REST-style endpoints for users, books, reviews, loans, collections, recommendations, and profile/account management. Authentication is JWT-based, and role checks are used to separate permissions for members, librarians, and admins.

### ✍️ Author

Designed and built by [Cara Notte](https://github.com/Cara-Notte).

## 🚀 Usage

1. Open the app homepage and create an account (or log in).
2. Browse the catalog, search for books, or open recommendations.
3. Open a book detail page to rate/review, favorite it, or add it to a collection.
4. Borrow books and manage returns/extensions from your loans page.
5. If you are a librarian/admin, use the management panels to maintain books and moderation tasks.

## 📸 Preview Screenshots

**Homepage: every book on the shelf, coloured by genre**

<img width="720" alt="Homepage: every book on the shelf, coloured by genre" src="docs/screenshots/home.png" />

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

- Node.js **18+**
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

The sample data comes with these accounts, for trying Libly on your own computer. Change every password before putting it online.

| Role | Username | Password |
| --- | --- | --- |
| Admin | `cara` | `paperback-5958` |
| Librarian | `ratih` | `bookmark-1880` |
| Librarian | `bagas` | `marginalia-6419` |
| Member | `nadia` | `colophon-9738` |
| Member | `rafi` | `frontispiece-9114` |
| Member | `lintang` | `endpaper-5000` |
| Member | `dewi` | `chapter-3758` |
| Member | `tobias` | `footnote-8611` |
| Member | `amara` | `epilogue-9035` |

Set environment variables (recommended):

- `DB_HOST`
- `DB_PORT`
- `DB_USER`
- `DB_PASSWORD`
- `DB_NAME`
- `JWT_SECRET`
- `JWT_EXPIRES` (optional, default `7d`)
- `USE_COOKIE_AUTH` (optional, set `true` to use cookie auth)

Run the server:

```bash
npm start
```

While developing, `npm run dev` restarts it whenever a file changes.

The app runs on:

- `http://localhost:3000` (or `PORT` if configured)

## 💭 Feedback and Contributing

Feedback, bug reports, and feature requests are welcome.

- Open an Issue in this repository for bugs or feature ideas.
- Start a Discussion if you want to suggest larger improvements or roadmap ideas.
- Pull requests are welcome for fixes, enhancements, and documentation improvements.
