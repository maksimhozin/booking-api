const router = require('express').Router();
const { Op } = require('sequelize');
const { Room } = require('../models');
const { check, isInt, isText, toInt, paginate, auth, requireRole } = require('../utils');

const admin = [auth, requireRole('ADMIN')];

async function findRoom(id) {
  const room = await Room.findByPk(toInt(id, 'id'));
  check(room, 'Room not found', 404);
  return room;
}

function fields({ name, capacity, floor } = {}) {
  check(isText(name), 'name is required');
  check(isInt(capacity), 'capacity must be a positive integer');
  check(isInt(floor, 0), 'floor must be a non-negative integer');
  return { name: name.trim(), capacity, floor };
}

router.get('/', async (req, res) => {
  const { minCapacity, floor } = req.query;
  const where = {};
  if (minCapacity !== undefined) where.capacity = { [Op.gte]: toInt(minCapacity, 'minCapacity') };
  if (floor !== undefined) {
    check(/^\d{1,3}$/.test(floor), 'floor must be a non-negative integer');
    where.floor = Number(floor);
  }
  res.json(await paginate(Room, req.query, { where, order: [['id', 'ASC']] }));
});

router.get('/:id', async (req, res) => res.json(await findRoom(req.params.id)));

router.post('/', admin, async (req, res) => {
  res.status(201).json(await Room.create(fields(req.body)));
});

router.put('/:id', admin, async (req, res) => {
  const room = await findRoom(req.params.id);
  res.json(await room.update(fields(req.body)));
});

router.delete('/:id', admin, async (req, res) => {
  await (await findRoom(req.params.id)).destroy();
  res.status(204).end();
});

module.exports = router;
