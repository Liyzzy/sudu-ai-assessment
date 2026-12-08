const {
  validateCreateOrderInput,
  validateStatusInput,
} = require('../services/validation');

const {
  canTransitionStatus,
  getNextRecommendedStatus,
  getTransitionNote,
} = require('../services/workflow');

const { attachPriorityToOrder } = require('../services/priorityEngine');


// Safely parses a positive whole number from query params like ?page=1&limit=20.
function parsePositiveInteger(rawValue, defaultValue) {
  if (rawValue === undefined || rawValue === null || rawValue === '') {
    return defaultValue;
  }

  const parsed = Number(rawValue);

  if (!Number.isInteger(parsed) || parsed <= 0) {
    return defaultValue;
  }

  return parsed;
}

// Sorts a copy of order list by Priority Score, Due Date, Quantity, Newest
function sortOrders(orders, sortBy) {
  const sorted = [...orders];

  sorted.sort(function (a, b) {
    if (sortBy === 'due_date') {
      const dateCompare = a.due_date.localeCompare(b.due_date);
      if (dateCompare !== 0) {
        return dateCompare;
      }
      return b.priority_score - a.priority_score;
    }

    if (sortBy === 'quantity') {
      if (b.quantity !== a.quantity) {
        return b.quantity - a.quantity;
      }
      return b.priority_score - a.priority_score;
    }

    if (sortBy === 'newest') {
      return b.id - a.id;
    }

    // Default sort, highest AI priority_score first, then earliest due date
    if (b.priority_score !== a.priority_score) {
      return b.priority_score - a.priority_score;
    }

    return a.due_date.localeCompare(b.due_date);
  });

  return sorted;
}

// Picks the single #1 highest-priority order for top banner
function pickRecommendedOrder(activeOrders) {
  if (!activeOrders || activeOrders.length === 0) {
    return null;
  }

  const enrichedActive = [];
  for (let i = 0; i < activeOrders.length; i++) {
    enrichedActive.push(attachPriorityToOrder(activeOrders[i]));
  }

  const pendingOrders = [];
  for (let i = 0; i < enrichedActive.length; i++) {
    if (enrichedActive[i].status === 'Pending') {
      pendingOrders.push(enrichedActive[i]);
    }
  }

  if (pendingOrders.length > 0) {
    const sortedPending = sortOrders(pendingOrders, 'priority');
    return sortedPending[0];
  }

  const sortedActive = sortOrders(enrichedActive, 'priority');
  return sortedActive[0];
}


// Creates all HTTP route handler functions for Production Orders.
function createOrderController(orderRepository) {

   // GET /api/orders
   // Supports query params: status, search, sort, page, limit.
  function listOrders(req, res, next) {
    try {
      const rawStatus = req.query.status;
      let statusFilter = 'All';

      if (rawStatus && rawStatus !== 'All') {
        const statusCheck = validateStatusInput(rawStatus);

        if (!statusCheck.isValid) {
          return res.status(400).json({
            error: statusCheck.error,
          });
        }

        statusFilter = statusCheck.cleanedStatus;
      }

      let searchFilter = '';
      if (typeof req.query.search === 'string') {
        searchFilter = req.query.search;
      }

      let sortBy = 'priority';
      if (typeof req.query.sort === 'string' && req.query.sort.trim().length > 0) {
        sortBy = req.query.sort.trim();
      }

      const page = parsePositiveInteger(req.query.page, 1);
      let limit = parsePositiveInteger(req.query.limit, 20);

      // Cap limit at 100 rows per page to protect server performance
      if (limit > 100) {
        limit = 100;
      }

      const matchingRows = orderRepository.findMatching({
        status: statusFilter,
        search: searchFilter,
      });

      const enrichedOrders = [];
      for (let i = 0; i < matchingRows.length; i++) {
        enrichedOrders.push(attachPriorityToOrder(matchingRows[i]));
      }

      const sortedOrders = sortOrders(enrichedOrders, sortBy);

      const totalItems = sortedOrders.length;
      let totalPages = Math.ceil(totalItems / limit);

      if (totalPages === 0) {
        totalPages = 1;
      }

      const startIndex = (page - 1) * limit;
      const paginatedOrders = sortedOrders.slice(startIndex, startIndex + limit);

      const summary = orderRepository.getStatusCounts();
      const activeOrders = orderRepository.findActiveOrders();
      const recommendedNextOrder = pickRecommendedOrder(activeOrders);

      return res.status(200).json({
        data: paginatedOrders,
        pagination: {
          page: page,
          limit: limit,
          totalItems: totalItems,
          totalPages: totalPages,
        },
        summary: summary,
        recommendedNextOrder: recommendedNextOrder,
      });
    } catch (error) {
      return next(error);
    }
  }

  
   // POST /api/orders
   // Creates a brand-new production order after validating input.
  function createOrder(req, res, next) {
    try {
      const validation = validateCreateOrderInput(req.body);

      if (!validation.isValid) {
        return res.status(400).json({
          error: 'Validation failed.',
          details: validation.errors,
        });
      }

      const createdOrder = orderRepository.create(validation.cleanedData);
      const enrichedOrder = attachPriorityToOrder(createdOrder);

      return res.status(201).json({
        message: 'Production order created successfully.',
        data: enrichedOrder,
      });
    } catch (error) {
      return next(error);
    }
  }

   // PATCH /api/orders/:id
   // Updates an order's status using workflow rules and logs the change to history.
  function updateOrderStatus(req, res, next) {
    try {
      const orderId = Number(req.params.id);

      if (!Number.isInteger(orderId) || orderId <= 0) {
        return res.status(400).json({
          error: 'Order ID must be a positive whole number.',
        });
      }

      const existingOrder = orderRepository.findById(orderId);

      if (!existingOrder) {
        return res.status(404).json({
          error: 'Production order not found.',
        });
      }

      // If caller sends a specific status, validate it. Otherwise use the next step.
      let targetStatus = '';

      if (req.body && req.body.status !== undefined) {
        const statusCheck = validateStatusInput(req.body.status);

        if (!statusCheck.isValid) {
          return res.status(400).json({
            error: statusCheck.error,
          });
        }

        targetStatus = statusCheck.cleanedStatus;
      } else {
        targetStatus = getNextRecommendedStatus(existingOrder.status);
      }

      const transitionCheck = canTransitionStatus(existingOrder.status, targetStatus);

      if (!transitionCheck.allowed) {
        return res.status(400).json({
          error: transitionCheck.reason,
        });
      }

      // Use custom note if provided, otherwise generate a clean default note
      let note = getTransitionNote(existingOrder.status, targetStatus);

      if (req.body && typeof req.body.note === 'string') {
        const trimmedNote = req.body.note.trim();
        if (trimmedNote.length > 0 && trimmedNote.length <= 200) {
          note = trimmedNote;
        }
      }

      const updatedOrder = orderRepository.updateStatus(
        existingOrder,
        targetStatus,
        note
      );

      const enrichedOrder = attachPriorityToOrder(updatedOrder);

      return res.status(200).json({
        message: 'Order status updated successfully.',
        data: enrichedOrder,
      });
    } catch (error) {
      return next(error);
    }
  }

  /**
   * GET /api/orders/:id/history
   * Returns the audit trail of status changes for one order.
   */
  function getOrderHistory(req, res, next) {
    try {
      const orderId = Number(req.params.id);

      if (!Number.isInteger(orderId) || orderId <= 0) {
        return res.status(400).json({
          error: 'Order ID must be a positive whole number.',
        });
      }

      const existingOrder = orderRepository.findById(orderId);

      if (!existingOrder) {
        return res.status(404).json({
          error: 'Production order not found.',
        });
      }

      const history = orderRepository.findHistoryByOrderId(orderId);

      return res.status(200).json({
        order_id: existingOrder.id,
        order_code: existingOrder.order_code,
        data: history,
      });
    } catch (error) {
      return next(error);
    }
  }

  return {
    listOrders,
    createOrder,
    updateOrderStatus,
    getOrderHistory,
  };
}

module.exports = {
  createOrderController,
};