const express = require('express');
const swaggerUi = require('swagger-ui-express');

const app = express();
app.use(express.json());
app.get('/', (req, res) => res.json({ status: 'ok', docs: '/api/docs' }));
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(require('./swagger')));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/rooms', require('./routes/rooms'));
app.use('/api/bookings', require('./routes/bookings'));
app.use((req, res) => res.status(404).json({ error: 'Route not found' }));
app.use((err, req, res, next) => {
  if (err.name === 'SequelizeUniqueConstraintError') return res.status(409).json({ error: 'Already exists' });
  const status = err.status || 500;
  if (status === 500) console.error(err);
  res.status(status).json({ error: status === 500 ? 'Internal server error' : err.message });
});

module.exports = app;
