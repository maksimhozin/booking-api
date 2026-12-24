const router = require('express').Router();
const { Op } = require('sequelize');
const { sequelize, Room, Booking } = require('../models');
const { check, isInt, isText, toInt, paginate, auth } = require('../utils');

router.use(auth);

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;
const isDate = (v) => typeof v === 'string' && ISO.test(v) && !Number.isNaN(Date.parse(v));

// ownership check: only the author or an admin
async function findOwn(req) {
  const booking = await Booking.findByPk(toInt(req.params.id, 'id'));
  check(booking, 'Booking not found', 404);
  check(booking.userId === req.user.id || req.user.role === 'ADMIN', 'Forbidden', 403);
  return booking;
}

async function save(body = {}, booking) {
  const { roomId, title, startsAt, endsAt } = body;
  check(isInt(roomId), 'roomId must be a positive integer');
  check(isText(title), 'title is required');
  check(isDate(startsAt) && isDate(endsAt), 'startsAt and endsAt must be ISO 8601 with time zone');
  const start = new Date(startsAt);
  const end = new Date(endsAt);
  check(start < end, 'endsAt must be after startsAt');

  return sequelize.transaction(async (transaction) => {
    // the room row is locked so two parallel requests cannot take the same slot
    const room = await Room.findByPk(roomId, { transaction, lock: true });
    check(room, 'Room not found', 404);
    const where = { roomId, startsAt: { [Op.lt]: end }, endsAt: { [Op.gt]: start } };
    if (booking) where.id = { [Op.ne]: booking.id };
    check(!(await Booking.findOne({ where, transaction })), 'Room is already booked for this time', 409);
    const data = { roomId, title: title.trim(), startsAt: start, endsAt: end };
    return booking
      ? booking.update(data, { transaction })
      : Booking.create({ ...data, userId: body.userId }, { transaction });
  });
}

router.get('/', async (req, res) => {
  const { roomId, date } = req.query;
  const where = req.user.role === 'ADMIN' ? {} : { userId: req.user.id };
  if (roomId !== undefined) where.roomId = toInt(roomId, 'roomId');
  if (date !== undefined) {
    const day = new Date(`${date}T00:00:00Z`);
    check(/^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(day.getTime()), 'date must be YYYY-MM-DD');
    where.startsAt = { [Op.lt]: new Date(day.getTime() + 24 * 3600 * 1000) };
    where.endsAt = { [Op.gt]: day };
  }
  res.json(await paginate(Booking, req.query, { where, order: [['startsAt', 'ASC'], ['id', 'ASC']] }));
});

router.get('/:id', async (req, res) => res.json(await findOwn(req)));

router.post('/', async (req, res) => {
  res.status(201).json(await save({ ...req.body, userId: req.user.id }));
});

router.put('/:id', async (req, res) => {
  res.json(await save(req.body, await findOwn(req)));
});

router.delete('/:id', async (req, res) => {
  await (await findOwn(req)).destroy();
  res.status(204).end();
});

module.exports = router;
