const { Sequelize, DataTypes: T } = require('sequelize');

const sequelize = process.env.NODE_ENV === 'test'
  ? new Sequelize({ dialect: 'sqlite', storage: ':memory:', logging: false })
  : new Sequelize(process.env.DATABASE_URL, { logging: false });

const required = (type, extra = {}) => ({ type, allowNull: false, ...extra });

const User = sequelize.define('User', {
  email: required(T.STRING, { unique: true }),
  passwordHash: required(T.STRING),
  role: required(T.STRING, { defaultValue: 'USER' }),
});
const Room = sequelize.define('Room', {
  name: required(T.STRING, { unique: true }),
  capacity: required(T.INTEGER),
  floor: required(T.INTEGER),
});
const Booking = sequelize.define('Booking', {
  title: required(T.STRING),
  startsAt: required(T.DATE),
  endsAt: required(T.DATE),
});
const RefreshToken = sequelize.define('RefreshToken', {
  tokenHash: required(T.STRING, { unique: true }),
  expiresAt: required(T.DATE),
});

const link = (parent, child, key) => {
  const options = { foreignKey: { name: key, allowNull: false }, onDelete: 'CASCADE' };
  parent.hasMany(child, options);
  child.belongsTo(parent, options);
};
link(User, Booking, 'userId');
link(Room, Booking, 'roomId');
link(User, RefreshToken, 'userId');

module.exports = { sequelize, User, Room, Booking, RefreshToken };
