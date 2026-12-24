process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret';
const request = require('supertest');
const app = require('../src/app');
const { sequelize, User } = require('../src/models');

const api = () => request(app);
const as = (token) => ({ Authorization: `Bearer ${token}` });
const creds = (name) => ({ email: `${name}@test.com`, password: 'password123' });
const slot = (from, to) => ({
  roomId: 1, title: 'Meeting',
  startsAt: `2027-01-15T${from}:00:00Z`, endsAt: `2027-01-15T${to}:00:00Z`,
});
let admin, alice, bob;

beforeAll(async () => {
  await sequelize.sync({ force: true });
  for (const name of ['admin', 'alice', 'bob']) await api().post('/api/auth/register').send(creds(name));
  await User.update({ role: 'ADMIN' }, { where: { email: 'admin@test.com' } });
  const login = async (name) => (await api().post('/api/auth/login').send(creds(name))).body;
  [admin, alice, bob] = [await login('admin'), await login('alice'), await login('bob')];
});
afterAll(() => sequelize.close());

test('register creates USER and rejects duplicates', async () => {
  const res = await api().post('/api/auth/register').send({ ...creds('carol'), role: 'ADMIN' });
  expect(res.status).toBe(201);
  expect(res.body.role).toBe('USER');
  expect((await api().post('/api/auth/register').send(creds('carol'))).status).toBe(409);
});

test('login returns tokens and rejects wrong password', async () => {
  expect(alice.accessToken).toBeDefined();
  const res = await api().post('/api/auth/login').send({ ...creds('alice'), password: 'wrong-password' });
  expect(res.status).toBe(401);
});

test('refresh token rotates and works only once', async () => {
  const body = { refreshToken: bob.refreshToken };
  expect((await api().post('/api/auth/refresh').send(body)).status).toBe(200);
  expect((await api().post('/api/auth/refresh').send(body)).status).toBe(401);
});

test('only admin can create rooms', async () => {
  const room = { name: 'Orion', capacity: 8, floor: 2 };
  expect((await api().post('/api/rooms').send(room)).status).toBe(401);
  expect((await api().post('/api/rooms').set(as(alice.accessToken)).send(room)).status).toBe(403);
  expect((await api().post('/api/rooms').set(as(admin.accessToken)).send(room)).status).toBe(201);
});

test('rooms support filtering and pagination', async () => {
  await api().post('/api/rooms').set(as(admin.accessToken)).send({ name: 'Vega', capacity: 2, floor: 1 });
  const page = await api().get('/api/rooms?limit=1&page=2');
  expect(page.body.data[0].name).toBe('Vega');
  expect(page.body.meta).toEqual({ page: 2, limit: 1, total: 2, pages: 2 });
  const filtered = await api().get('/api/rooms?minCapacity=5');
  expect(filtered.body.data.map((r) => r.name)).toEqual(['Orion']);
});

test('booking CRUD and overlap protection', async () => {
  const auth = as(alice.accessToken);
  const created = await api().post('/api/bookings').set(auth).send(slot('10', '11'));
  expect(created.status).toBe(201);
  expect((await api().post('/api/bookings').set(auth).send(slot('10', '12'))).status).toBe(409);
  const url = `/api/bookings/${created.body.id}`;
  expect((await api().get(url).set(auth)).status).toBe(200);
  expect((await api().put(url).set(auth).send(slot('10', '12'))).status).toBe(200);
  expect((await api().delete(url).set(auth)).status).toBe(204);
  expect((await api().get(url).set(auth)).status).toBe(404);
});

test('owner check protects bookings, admin has access', async () => {
  const { body } = await api().post('/api/bookings').set(as(alice.accessToken)).send(slot('14', '15'));
  const url = `/api/bookings/${body.id}`;
  expect((await api().get(url).set(as(bob.accessToken))).status).toBe(403);
  expect((await api().put(url).set(as(bob.accessToken)).send(slot('14', '16'))).status).toBe(403);
  expect((await api().delete(url).set(as(bob.accessToken))).status).toBe(403);
  expect((await api().get('/api/bookings').set(as(bob.accessToken))).body.meta.total).toBe(0);
  expect((await api().get('/api/bookings?date=2027-01-15').set(as(admin.accessToken))).body.meta.total).toBe(1);
});

test('admin can update and delete a room', async () => {
  const auth = as(admin.accessToken);
  const res = await api().put('/api/rooms/2').set(auth).send({ name: 'Vega', capacity: 4, floor: 1 });
  expect(res.body.capacity).toBe(4);
  expect((await api().delete('/api/rooms/2').set(auth)).status).toBe(204);
  expect((await api().get('/api/rooms/2')).status).toBe(404);
});
