import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User, UserData } from './models.js';
import { dbReady } from './db.js';

const JWT_SECRET = process.env.JWT_SECRET || 'dev-insecure-secret-change-me';
const TOKEN_TTL = '30d';

const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function sign(user) {
  return jwt.sign({ id: user._id.toString() }, JWT_SECRET, { expiresIn: TOKEN_TTL });
}
function publicUser(u) {
  return { id: u._id.toString(), name: u.name, email: u.email };
}
function requireDB(res) {
  if (!dbReady()) {
    res.status(503).json({ error: 'Login is not available — the database is not configured yet.' });
    return false;
  }
  return true;
}

export async function signup(req, res) {
  if (!requireDB(res)) return;
  try {
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (!name) return res.status(400).json({ error: 'Name is required.' });
    if (!emailRe.test(email)) return res.status(400).json({ error: 'Enter a valid email address.' });
    if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters.' });

    if (await User.findOne({ email })) return res.status(409).json({ error: 'An account with this email already exists.' });

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ name, email, passwordHash });
    await UserData.create({ userId: user._id });
    return res.json({ token: sign(user), user: publicUser(user) });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}

export async function login(req, res) {
  if (!requireDB(res)) return;
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const user = await User.findOne({ email });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    return res.json({ token: sign(user), user: publicUser(user) });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}

// Express middleware: verifies the Bearer token and attaches req.userId.
export async function authMiddleware(req, res, next) {
  if (!requireDB(res)) return;
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return res.status(401).json({ error: 'Not signed in.' });
  try {
    const { id } = jwt.verify(token, JWT_SECRET);
    req.userId = id;
    next();
  } catch {
    return res.status(401).json({ error: 'Session expired — please sign in again.' });
  }
}

export async function me(req, res) {
  try {
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ error: 'User not found.' });
    return res.json({ user: publicUser(user) });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
