const express = require('express');

// Connects each /api/orders URL path to its controller handler
function createOrderRoutes(orderController) {
  const router = express.Router();

  router.get('/', orderController.listOrders);
  router.post('/', orderController.createOrder);
  router.patch('/:id', orderController.updateOrderStatus);
  router.get('/:id/history', orderController.getOrderHistory);

  return router;
}

module.exports = {
  createOrderRoutes,
};