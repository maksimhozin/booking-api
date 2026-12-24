const bcrypt = require('bcryptjs');
const app = require('./app');
const { sequelize, User } = require('./models');

async function start() {
  const { DATABASE_URL, JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD, PORT = 3000 } = process.env;
  if (!DATABASE_URL || !JWT_SECRET) throw new Error('DATABASE_URL and JWT_SECRET are required');
  await sequelize.sync();
  if (ADMIN_EMAIL && ADMIN_PASSWORD) {
    const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 10);
    await User.findOrCreate({ where: { email: ADMIN_EMAIL.toLowerCase() }, defaults: { passwordHash, role: 'ADMIN' } });
  }
  app.listen(PORT, () => console.log(`Listening on ${PORT}`));
}

start().catch((e) => { console.error(e); process.exit(1); });
