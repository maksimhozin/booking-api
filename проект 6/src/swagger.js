const json = (schema) => ({ content: { 'application/json': { schema } } });
const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const obj = (properties) => ({ type: 'object', required: Object.keys(properties), properties });
const str = (example) => ({ type: 'string', example });
const int = (example) => ({ type: 'integer', example });
const list = (name) => obj({ data: { type: 'array', items: ref(name) }, meta: ref('Meta') });
const query = (name, schema) => ({ in: 'query', name, schema });
const id = { in: 'path', name: 'id', required: true, schema: int(1) };
const paging = [query('page', int(1)), query('limit', int(10))];
const errors = { 400: 'Validation error', 401: 'Unauthorized', 403: 'Forbidden', 404: 'Not found', 409: 'Conflict' };

function op(tag, summary, status, result, { body, params, secure, codes = [] } = {}) {
  const responses = { [status]: { description: 'Success', ...(result && json(result)) } };
  codes.forEach((c) => { responses[c] = { description: errors[c], ...json(ref('Error')) }; });
  return {
    tags: [tag], summary, responses,
    ...(params && { parameters: params }),
    ...(body && { requestBody: { required: true, ...json(ref(body)) } }),
    ...(secure && { security: [{ bearerAuth: [] }] }),
  };
}

function crud(tag, model, input, filters, { publicRead, writeCodes }) {
  const read = !publicRead;
  const readCodes = read ? [401, 403] : [];
  return {
    [`/api/${tag}`]: {
      get: op(tag, `List ${tag}`, 200, list(model), { params: [...filters, ...paging], secure: read, codes: [400, ...(read ? [401] : [])] }),
      post: op(tag, `Create ${model}`, 201, ref(model), { body: input, secure: true, codes: writeCodes }),
    },
    [`/api/${tag}/{id}`]: {
      get: op(tag, `Get ${model}`, 200, ref(model), { params: [id], secure: read, codes: [400, 404, ...readCodes] }),
      put: op(tag, `Update ${model}`, 200, ref(model), { params: [id], body: input, secure: true, codes: [...new Set([...writeCodes, 404])] }),
      delete: op(tag, `Delete ${model}`, 204, null, { params: [id], secure: true, codes: [400, 401, 403, 404] }),
    },
  };
}

const roomInput = { name: str('Orion'), capacity: int(8), floor: int(2) };
const bookingInput = {
  roomId: int(1), title: str('Team meeting'),
  startsAt: str('2027-01-15T10:00:00Z'), endsAt: str('2027-01-15T11:00:00Z'),
};

module.exports = {
  openapi: '3.0.3',
  info: { title: 'Meeting Room Booking API', version: '1.0.0' },
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
    schemas: {
      Credentials: obj({ email: str('user@example.com'), password: str('password123') }),
      User: obj({ id: int(1), email: str('user@example.com'), role: { type: 'string', enum: ['USER', 'ADMIN'] } }),
      Tokens: obj({ accessToken: str('eyJ...'), refreshToken: str('a1b2...') }),
      RefreshInput: obj({ refreshToken: str('a1b2...') }),
      RoomInput: obj(roomInput),
      Room: obj({ id: int(1), ...roomInput }),
      BookingInput: obj(bookingInput),
      Booking: obj({ id: int(1), userId: int(1), ...bookingInput }),
      Meta: obj({ page: int(1), limit: int(10), total: int(25), pages: int(3) }),
      Error: obj({ error: str('Message') }),
    },
  },
  paths: {
    '/api/auth/register': { post: op('auth', 'Register', 201, ref('User'), { body: 'Credentials', codes: [400, 409] }) },
    '/api/auth/login': { post: op('auth', 'Login', 200, ref('Tokens'), { body: 'Credentials', codes: [400, 401] }) },
    '/api/auth/refresh': { post: op('auth', 'Refresh tokens', 200, ref('Tokens'), { body: 'RefreshInput', codes: [401] }) },
    '/api/auth/logout': { post: op('auth', 'Logout', 204, null, { body: 'RefreshInput', codes: [401] }) },
    ...crud('rooms', 'Room', 'RoomInput', [query('minCapacity', int(4)), query('floor', int(2))],
      { publicRead: true, writeCodes: [400, 401, 403, 409] }),
    ...crud('bookings', 'Booking', 'BookingInput', [query('roomId', int(1)), query('date', str('2027-01-15'))],
      { publicRead: false, writeCodes: [400, 401, 403, 404, 409] }),
  },
};
