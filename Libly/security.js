const crypto = require('crypto');
const bcrypt = require('bcrypt');
const helmet = require('helmet');
const jwt = require('jsonwebtoken');
const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
const { getPool } = require('./db');
const { HttpError } = require('./validate');

const production = process.env.NODE_ENV === 'production';
const MINUTE = 60 * 1000;
const SESSION_DAYS = 7;
const PASSWORD_ROUNDS = 12;

// ---------------------------------------------------------------------------
// Sessions
// ---------------------------------------------------------------------------
function sessionSecret() {
  const secret = process.env.JWT_SECRET;
  if (secret && secret.length >= 32) return secret;
  if (production || secret) {
    throw new Error('Set JWT_SECRET to a random value of at least 32 characters.');
  }
  console.warn('JWT_SECRET is not set, so everyone is signed out whenever the server restarts.');
  return crypto.randomBytes(32).toString('hex');
}

const SECRET = sessionSecret();
const COOKIE = production ? '__Host-libly' : 'libly';
const cookieOptions = { httpOnly: true, sameSite: 'strict', secure: production, path: '/' };

/** Changes with the password, which ends every session opened before. */
const passwordMark = hash => crypto.createHmac('sha256', SECRET).update(hash).digest('base64url').slice(0, 22);

function startSession(res, user) {
  const token = jwt.sign({ mark: passwordMark(user.password_hash) }, SECRET, {
    algorithm: 'HS256', subject: String(user.id), expiresIn: `${SESSION_DAYS}d`
  });
  res.cookie(COOKIE, token, { ...cookieOptions, maxAge: SESSION_DAYS * 24 * 60 * MINUTE });
}

const endSession = res => res.clearCookie(COOKIE, cookieOptions);

/** Only for signed-in people. Reads the account each time, so changes to it count at once. */
async function signedIn(req, res, next) {
  let claims;
  try {
    claims = jwt.verify(req.cookies[COOKIE] || '', SECRET, { algorithms: ['HS256'] });
  } catch (_) {
    throw new HttpError(401, 'Sign in to do that.');
  }
  const [[user]] = await getPool().query(
    'SELECT id, username, role, is_active, password_hash FROM users WHERE id = ?', [claims.sub]
  );
  if (!user || !user.is_active || passwordMark(user.password_hash) !== claims.mark) {
    endSession(res);
    throw new HttpError(401, 'Your session has ended. Sign in again.');
  }
  req.user = { id: user.id, username: user.username, role: user.role };
  next();
}

/** Only for these account types. Use after `signedIn`. */
const only = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) throw new HttpError(403, 'Your account can’t do that.');
  next();
};

// ---------------------------------------------------------------------------
// Passwords
// ---------------------------------------------------------------------------
const hashPassword = password => bcrypt.hash(password, PASSWORD_ROUNDS);
const unusedHash = bcrypt.hashSync(crypto.randomBytes(16).toString('hex'), PASSWORD_ROUNDS);

/** Takes the same time whether or not the account exists. */
async function passwordMatches(password, user) {
  const matches = await bcrypt.compare(password, user ? user.password_hash : unusedHash);
  return Boolean(user) && matches;
}

const needsRehash = hash => bcrypt.getRounds(hash) < PASSWORD_ROUNDS;

// ---------------------------------------------------------------------------
// Protection for every request
// ---------------------------------------------------------------------------
const headers = helmet({
  contentSecurityPolicy: {
    useDefaults: false,
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      scriptSrcAttr: ["'none'"],
      styleSrc: ["'self'"],
      // Covers and spines carry their colours and sizes in style attributes.
      styleSrcAttr: ["'unsafe-inline'"],
      imgSrc: ["'self'", 'data:', 'https:'],
      fontSrc: ["'self'"],
      connectSrc: ["'self'"],
      objectSrc: ["'none'"],
      baseUri: ["'none'"],
      formAction: ["'self'"],
      frameAncestors: ["'none'"],
      ...(production && { upgradeInsecureRequests: [] })
    }
  },
  frameguard: { action: 'deny' },
  strictTransportSecurity: production
});

function hostOf(origin) {
  try { return new URL(origin).host; } catch (_) { return null; }
}

/** Refuse changes that another website asks the visitor’s browser to make. */
function sameSiteOnly(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const { origin } = req.headers;
  const fetchSite = req.headers['sec-fetch-site'];
  const foreign = (fetchSite && !['same-origin', 'none'].includes(fetchSite))
    || (origin && hostOf(origin) !== req.host);
  if (foreign) throw new HttpError(403, 'That request came from another website.');
  next();
}

const limit = (minutes, max, message, options = {}) => rateLimit({
  windowMs: minutes * MINUTE,
  limit: max,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: () => { throw new HttpError(429, message); },
  ...options
});

const address = req => ipKeyGenerator(req.ip);
const LATER = 'Too many tries. Wait 15 minutes, then try again.';

const limits = {
  requests: limit(1, 600, 'Too many requests. Wait a minute, then try again.'),
  signUps: limit(60, 20, 'Too many new accounts from this connection. Try again in an hour.'),
  // Failed sign-ins only: a few for one account, more for one connection.
  signInsToAccount: limit(15, 8, LATER, {
    skipSuccessfulRequests: true,
    keyGenerator: req => `${address(req)} ${String(req.body?.username).trim().toLowerCase().slice(0, 100)}`
  }),
  signIns: limit(15, 40, LATER, { skipSuccessfulRequests: true }),
  passwordChecks: limit(15, 8, LATER, { skipSuccessfulRequests: true, keyGenerator: req => `user ${req.user.id}` })
};

// ---------------------------------------------------------------------------
// Audit log
// ---------------------------------------------------------------------------
/** Record who did what. A failure to record never stops the action itself. */
async function audit(userId, action, entityType = null, entityId = null, metadata = null) {
  try {
    await getPool().query(
      'INSERT INTO audit_logs (user_id, action, entity_type, entity_id, metadata) VALUES (?, ?, ?, ?, ?)',
      [userId, action, entityType, entityId, metadata && JSON.stringify(metadata)]
    );
  } catch (error) {
    console.error('Audit log failed:', error.message);
  }
}

module.exports = {
  production, headers, sameSiteOnly, limits, signedIn, only, startSession, endSession,
  hashPassword, passwordMatches, needsRehash, audit
};
