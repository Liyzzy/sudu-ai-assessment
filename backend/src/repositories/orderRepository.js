// Create a repository object that runs all SQLite queries for production orders.
function createOrderRepository(db) {
  // Returns orders matching optional status and search filters.
  function findMatching(filters) {
    const conditions = [];
    const params = [];

    if (filters.status && filters.status !== 'All') {
      conditions.push('status = ?');
      params.push(filters.status);
    }

    if (filters.search && filters.search.trim().length > 0) {
      const searchTerm = `%${filters.search.trim().toLowerCase()}%`;
      conditions.push('(LOWER(product_name) LIKE ? OR LOWER(order_code) LIKE ?)');
      params.push(searchTerm);
      params.push(searchTerm);
    }

    let sql = 'SELECT * FROM production_orders';

    if (conditions.length > 0) {
      sql = `${sql} WHERE ${conditions.join(' AND ')}`;
    }

    sql = `${sql} ORDER BY due_date ASC, id DESC`;

    const statement = db.prepare(sql);
    return statement.all(...params);
  }


  // Returns all orders that are not yet Completed (Pending or In Progress).
  function findActiveOrders() {
    const statement = db.prepare(`
      SELECT * FROM production_orders
      WHERE status IN ('Pending', 'In Progress')
      ORDER BY due_date ASC
    `);

    return statement.all();
  }

  // Counts how many orders are in each status for the dashboard summary cards.
  function getStatusCounts() {
    const rows = db.prepare(`
      SELECT status, COUNT(*) AS count
      FROM production_orders
      GROUP BY status
    `).all();

    const summary = {
      total: 0,
      pending: 0,
      inProgress: 0,
      completed: 0,
    };

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      summary.total = summary.total + row.count;

      if (row.status === 'Pending') {
        summary.pending = row.count;
      } else if (row.status === 'In Progress') {
        summary.inProgress = row.count;
      } else if (row.status === 'Completed') {
        summary.completed = row.count;
      }
    }

    return summary;
  }

  
  // Finds a single order by its numeric ID. Returns undefined if not found.
  function findById(orderId) {
    const statement = db.prepare('SELECT * FROM production_orders WHERE id = ?');
    return statement.get(orderId);
  }


  // Returns the audit trail (status history) for a specific order, newest first.
  function findHistoryByOrderId(orderId) {
    const statement = db.prepare(`
      SELECT id, order_id, previous_status, new_status, note, changed_at
      FROM order_status_history
      WHERE order_id = ?
      ORDER BY id DESC
    `);

    return statement.all(orderId);
  }

  // Creates a new production order and writes its first history record together
  function create(orderData) {
    const insertOrderTransaction = db.transaction(function (data) {
      const maxRow = db.prepare('SELECT MAX(id) AS maxId FROM production_orders').get();

      let nextNumber = 1;
      if (maxRow && maxRow.maxId !== null) {
        nextNumber = maxRow.maxId + 1;
      }

      const currentYear = new Date().getFullYear();
      const paddedNumber = String(nextNumber).padStart(3, '0');
      const orderCode = `PO-${currentYear}-${paddedNumber}`;

      const insertOrderStmt = db.prepare(`
        INSERT INTO production_orders (
          order_code,
          product_name,
          quantity,
          status,
          due_date
        ) VALUES (?, ?, ?, 'Pending', ?)
      `);

      const result = insertOrderStmt.run(
        orderCode,
        data.product_name,
        data.quantity,
        data.due_date
      );

      const createdOrderId = result.lastInsertRowid;

      const insertHistoryStmt = db.prepare(`
        INSERT INTO order_status_history (
          order_id,
          previous_status,
          new_status,
          note
        ) VALUES (?, NULL, 'Pending', 'Production order created')
      `);

      insertHistoryStmt.run(createdOrderId);

      return findById(createdOrderId);
    });

    return insertOrderTransaction(orderData);
  }

  // Updates an order's status, sets started_at / completed_at timestamps,
  // and writes a new entry to order_status_history in one transaction.
  function updateStatus(existingOrder, nextStatus, note) {
    const updateTransaction = db.transaction(function () {
      const now = new Date().toISOString();

      let startedAt = existingOrder.started_at;
      let completedAt = existingOrder.completed_at;

      if (nextStatus === 'In Progress') {
        if (!startedAt) {
          startedAt = now;
        }
        completedAt = null;
      } else if (nextStatus === 'Completed') {
        if (!startedAt) {
          startedAt = now;
        }
        completedAt = now;
      } else if (nextStatus === 'Pending') {
        completedAt = null;
      }

      const updateStmt = db.prepare(`
        UPDATE production_orders
        SET status = ?,
            started_at = ?,
            completed_at = ?,
            updated_at = ?
        WHERE id = ?
      `);

      updateStmt.run(
        nextStatus,
        startedAt,
        completedAt,
        now,
        existingOrder.id
      );

      const insertHistoryStmt = db.prepare(`
        INSERT INTO order_status_history (
          order_id,
          previous_status,
          new_status,
          note
        ) VALUES (?, ?, ?, ?)
      `);

      insertHistoryStmt.run(
        existingOrder.id,
        existingOrder.status,
        nextStatus,
        note
      );

      return findById(existingOrder.id);
    });

    return updateTransaction();
  }

  return {
    findMatching,
    findActiveOrders,
    getStatusCounts,
    findById,
    findHistoryByOrderId,
    create,
    updateStatus,
  };
}

module.exports = {
  createOrderRepository,
};