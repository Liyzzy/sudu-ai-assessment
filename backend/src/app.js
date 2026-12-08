const express = require('express');
const cors = require('cors');

const { createOrderRepository } = require('./repositories/orderRepository');
const { createOrderController } = require('./controllers/orderController');
const { createOrderRoutes } = require('./routes/orderRoutes');
const { createAuthRoutes } = require('./routes/authRoutes');
const { requireAuth } = require('./middleware/authMiddleware');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

function createApp(db) {
  const app = express();

  // Allow our Vue frontend to call this API
  app.use(cors());

  // Automatically read JSON request bodies
  app.use(express.json());

  // Simple public health check route (for Render / monitoring)
  app.get('/api/health', function (req, res) {
    res.status(200).json({
      status: 'ok',
      service: 'sudu-production-orders-api',
      timestamp: new Date().toISOString(),
    });
  });

  // Public authentication routes (login + token check)
  app.use('/api/auth', createAuthRoutes());

  // Wire up our 3 clean layers: Repository -> Controller -> Routes
  const orderRepository = createOrderRepository(db);
  const orderController = createOrderController(orderRepository);
  const orderRoutes = createOrderRoutes(orderController);

  // Protect all /api/orders routes with our JWT Security Guard
  app.use('/api/orders', requireAuth, orderRoutes);

  // Safety nets for unknown URLs (404) and unexpected errors (400 / 500)
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = {
  createApp,
};