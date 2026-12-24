/* Builds the copy of Libly that runs without a server, for GitHub Pages.
   Run `npm run build:pages` after changing the pages, the catalog or the presets. */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const pages = path.join(root, 'Libly', 'public');
const out = path.join(root, 'docs');
const read = (...parts) => fs.readFileSync(path.join(...parts), 'utf8');
const write = (name, text) => fs.writeFileSync(path.join(out, name), text);

// Everything in docs is built, apart from the pictures the README uses.
for (const name of fs.existsSync(out) ? fs.readdirSync(out) : []) {
  if (name !== 'screenshots') fs.rmSync(path.join(out, name), { recursive: true });
}
fs.cpSync(pages, out, { recursive: true });

const POLICY = "default-src 'self'; script-src 'self'; script-src-attr 'none'; style-src 'self'; "
  + "style-src-attr 'unsafe-inline'; img-src 'self' data: https:; font-src 'self'; connect-src 'self'; "
  + "object-src 'none'; base-uri 'none'; form-action 'self'";

function swap(text, from, to, file) {
  if (!text.includes(from)) throw new Error(`${file} no longer contains: ${from}`);
  return text.replaceAll(from, to);
}

for (const file of fs.readdirSync(pages)) {
  if (file.endsWith('.html')) {
    let html = read(pages, file);
    html = swap(html, '<meta charset="UTF-8">', `<meta charset="UTF-8">\n    <meta http-equiv="Content-Security-Policy" content="${POLICY}">`, file);
    // The library has to be ready before ui.js looks for who is signed in.
    html = swap(html, '    <script src="art.js"></script>', ['validate', 'presets', 'api', 'art']
      .map(name => `    <script src="${name}.js"></script>`).join('\n'), file);
    html = swap(html, '    <script src="navigation.js"></script>',
      '    <script src="navigation.js"></script>\n    <script src="extras.js"></script>', file);
    write(file, html);
  }
}

// Who is signed in belongs to the tab too, so it ends together with the rest.
for (const file of ['ui.js', 'account_settings.js']) {
  write(file, swap(read(pages, file), 'localStorage', 'sessionStorage', file));
}

// The same checks the server runs, for a page instead of Node.
write('validate.js', `const check = (() => {\nconst module = {};\n${read(root, 'Libly', 'validate.js')}\nreturn module.exports;\n})();\n`);
for (const file of ['presets.js', 'api.js', 'extras.js', 'library.json']) {
  fs.copyFileSync(path.join(__dirname, file), path.join(out, file));
}
write('.nojekyll', '');
console.log(`Built ${fs.readdirSync(out).length} files in docs/`);
