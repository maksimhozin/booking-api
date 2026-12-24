const jwt = require('jsonwebtoken');

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const check = (ok, message, status = 400) => { if (!ok) throw new HttpError(status, message); };

const isInt = (v, min = 1) => Number.isInteger(v) && v >= min && v <= 1000000;
const isText = (v) => typeof v === 'string' && v.trim().length > 0 && v.length <= 200;

// query and path parameters arrive as strings
function toInt(value, name, fallback) {
  if (value === undefined && fallback !== undefined) return fallback;
  const n = Number(value);
  check(isInt(n), `${name} must be a positive integer`);
  return n;
}

async function paginate(model, query, options) {
  const page = toInt(query.page, 'page', 1);
  const limit = toInt(query.limit, 'limit', 10);
  check(limit <= 100, 'limit must be <= 100');
  const { rows, count } = await model.findAndCountAll({ ...options, limit, offset: (page - 1) * limit });
  return { data: rows, meta: { page, limit, total: count, pages: Math.ceil(count / limit) } };
}

function auth(req, res, next) {
  const [type, token] = (req.headers.authorization || '').split(' ');
  check(type === 'Bearer' && token, 'Authorization required', 401);
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    throw new HttpError(401, 'Invalid or expired token');
  }
  next();
}

const requireRole = (role) => (req, res, next) => {
  check(req.user.role === role, 'Forbidden', 403);
  next();
};

module.exports = { HttpError, check, isInt, isText, toInt, paginate, auth, requireRole };
