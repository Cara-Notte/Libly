const check = (() => {
const module = {};
/** A problem the visitor can fix. Its message is shown to them. */
class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const fail = message => { throw new HttpError(400, message); };

/** A row id from a URL or a request body. */
function id(value, name = 'ID') {
  const text = typeof value === 'number' ? String(value) : value;
  if (typeof text !== 'string' || !/^[1-9]\d{0,14}$/.test(text)) fail(`${name} isn’t valid.`);
  return Number(text);
}

function idList(value, name) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.length > 50) fail(`${name} must be a list of up to 50 IDs.`);
  return [...new Set(value.map(item => id(item, name)))];
}

/** Trimmed text, or null when it is empty and not required. */
function text(value, name, { max, required = false } = {}) {
  if (value !== undefined && value !== null && typeof value !== 'string') fail(`${name} must be text.`);
  const trimmed = (value || '').trim();
  if (!trimmed) return required ? fail(`${name} is required.`) : null;
  if (trimmed.length > max) fail(`${name} can’t be longer than ${max} characters.`);
  return trimmed;
}

function integer(value, name, { min, max, required = false }) {
  if (value === undefined || value === null) return required ? fail(`${name} is required.`) : null;
  if (!Number.isInteger(value) || value < min || value > max) fail(`${name} must be a whole number from ${min} to ${max}.`);
  return value;
}

function boolean(value, name) {
  if (typeof value !== 'boolean') fail(`${name} must be true or false.`);
  return value;
}

function date(value, name) {
  if (value === undefined || value === null || value === '') return null;
  const valid = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().startsWith(value);
  return valid ? value : fail(`${name} must be a real date.`);
}

function webAddress(value, name, max) {
  const address = text(value, name, { max });
  if (!address) return null;
  let url;
  try { url = new URL(address); } catch (_) { fail(`${name} must be a full web address.`); }
  if (url.protocol !== 'https:' || url.username || url.password) fail(`${name} must start with https://.`);
  if (url.href.length > max) fail(`${name} can’t be longer than ${max} characters.`);
  return url.href;
}

/** A cover Libly keeps itself, such as covers/12.webp, or one on another site. */
function cover(value) {
  const address = text(value, 'Cover address', { max: 255 });
  return /^covers\/\d+\.webp$/.test(address || '') ? address : webAddress(value, 'Cover address', 255);
}

function email(value) {
  const address = text(value, 'Email', { max: 255 });
  if (address && !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(address)) fail('That email address isn’t valid.');
  return address;
}

function username(value) {
  const name = (text(value, 'Username', { max: 100, required: true })).normalize('NFKC');
  if (!/^[\p{L}\p{M}\p{N}._-]{3,50}$/u.test(name)) {
    fail('Use 3 to 50 letters, numbers, dots, dashes or underscores in your username.');
  }
  return name;
}

const COMMON_PASSWORDS = new Set(`password password1 password12 password123 password1234 passw0rd p@ssw0rd p@ssword
  12345678 123456789 1234567890 0123456789 87654321 987654321 0987654321 123123123 12341234 11223344 1q2w3e4r
  1q2w3e4r5t 1qaz2wsx qwertyui qwertyuiop qwerty12 qwerty123 qwerty1234 asdfghjk asdfghjkl zxcvbnm1 zaq12wsx
  abcd1234 abc12345 abcdefgh abcdefg1 iloveyou iloveyou1 sunshine princess football baseball basketball superman
  batman123 trustno1 welcome1 welcome123 letmein1 letmein123 admin123 admin1234 administrator administrator1 changeme
  changeme1 changeme123 whatever computer internet starwars pokemon1 dragon123 monkey123 michelle jennifer
  liverpool chelsea1 arsenal1 bismillah indonesia indonesia1 jakarta1 jakarta123 sayangku sayang123 rahasia1 rahasia123
  librarian library1 library123 liblylibly libly123 libly1234`.split(/\s+/));

/** Returns the password unchanged, or explains why it can’t be used. */
function newPassword(value, name = '') {
  if (typeof value !== 'string' || value.length < 8) fail('Use at least 8 characters in your password.');
  // bcrypt ignores everything after the 72nd byte.
  if (new TextEncoder().encode(value).length > 72) fail('That password is too long. Use up to 72 characters.');
  const plain = value.toLowerCase();
  if (COMMON_PASSWORDS.has(plain) || new Set(plain).size < 4) fail('That password is too easy to guess. Pick another one.');
  if (name && plain.includes(name.toLowerCase())) fail('Don’t use your username in your password.');
  return value;
}

/** A password to check. A wrong type can’t match anything. */
function givenPassword(value, name) {
  return typeof value === 'string' && value ? value : fail(`${name} is required.`);
}

/** Page and size of a list, kept inside sensible limits. */
function paging(query, defaultLimit) {
  const number = (value, fallback, max) => {
    const parsed = typeof value === 'string' && /^\d{1,6}$/.test(value) ? Number(value) : fallback;
    return Math.min(Math.max(parsed, 1), max);
  };
  const page = number(query.page, 1, 100000);
  const limit = number(query.limit, defaultLimit, 1000);
  return { page, limit, offset: (page - 1) * limit };
}

const queryText = value => (typeof value === 'string' ? value.trim().slice(0, 100) : '');

module.exports = {
  HttpError, id, idList, text, integer, boolean, date, webAddress, cover, email,
  username, newPassword, givenPassword, paging, queryText
};

return module.exports;
})();
