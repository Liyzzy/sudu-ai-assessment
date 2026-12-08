const { createDatabaseConnection } = require('./database');

// Builds a YYYY-MM-DD date string relative to today
function getDateFromToday(daysOffset) {
  const date = new Date();
  date.setDate(date.getDate() + daysOffset);

  const year = date.getFullYear();
  const monthNumber = date.getMonth() + 1;
  const month = String(monthNumber).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

// Inserts 8 realistic manufacturing orders only when the database is empty
function seedIfEmpty(db) {
  const countRow = db.prepare('SELECT COUNT(*) AS total FROM production_orders').get();

  if (countRow.total > 0) {
    return {
      seeded: false,
      existingCount: countRow.total,
    };
  }

  const nowTimestamp = new Date().toISOString();

  const sampleOrders = [
    {
      order_code: 'PO-2026-001',
      product_name: 'CNC Aluminum Sensor Housing',
      quantity: 850,
      status: 'Pending',
      due_date: getDateFromToday(1),
      started_at: null,
      completed_at: null,
    },
    {
      order_code: 'PO-2026-002',
      product_name: 'Industrial PCB Controller Board v4',
      quantity: 500,
      status: 'In Progress',
      due_date: getDateFromToday(2),
      started_at: nowTimestamp,
      completed_at: null,
    },
    {
      order_code: 'PO-2026-003',
      product_name: 'Hydraulic Valve Block Assembly',
      quantity: 120,
      status: 'Pending',
      due_date: getDateFromToday(3),
      started_at: null,
      completed_at: null,
    },
    {
      order_code: 'PO-2026-004',
      product_name: 'Stainless Steel Conveyor Bracket',
      quantity: 1200,
      status: 'In Progress',
      due_date: getDateFromToday(5),
      started_at: nowTimestamp,
      completed_at: null,
    },
    {
      order_code: 'PO-2026-005',
      product_name: 'Thermal Cooling Fin Pack',
      quantity: 300,
      status: 'Pending',
      due_date: getDateFromToday(9),
      started_at: null,
      completed_at: null,
    },
    {
      order_code: 'PO-2026-006',
      product_name: 'Automated Optical Lens Mount',
      quantity: 75,
      status: 'Pending',
      due_date: getDateFromToday(14),
      started_at: null,
      completed_at: null,
    },
    {
      order_code: 'PO-2026-007',
      product_name: 'Precision Gear Shaft Kit',
      quantity: 400,
      status: 'Completed',
      due_date: getDateFromToday(-1),
      started_at: nowTimestamp,
      completed_at: nowTimestamp,
    },
    {
      order_code: 'PO-2026-008',
      product_name: 'Power Supply Enclosure Case',
      quantity: 600,
      status: 'Completed',
      due_date: getDateFromToday(-3),
      started_at: nowTimestamp,
      completed_at: nowTimestamp,
    },
  ];

  const insertOrderStmt = db.prepare(`
    INSERT INTO production_orders (
      order_code,
      product_name,
      quantity,
      status,
      due_date,
      started_at,
      completed_at
    ) VALUES (
      @order_code,
      @product_name,
      @quantity,
      @status,
      @due_date,
      @started_at,
      @completed_at
    )
  `);

  const insertHistoryStmt = db.prepare(`
    INSERT INTO order_status_history (
      order_id,
      previous_status,
      new_status,
      note
    ) VALUES (?, ?, ?, ?)
  `);

  const insertAll = db.transaction(function (orders) {
    for (let i = 0; i < orders.length; i++) {
      const order = orders[i];
      const result = insertOrderStmt.run(order);
      const newOrderId = result.lastInsertRowid;

      insertHistoryStmt.run(newOrderId, null, 'Pending', 'Production order created');

      if (order.status === 'In Progress') {
        insertHistoryStmt.run(newOrderId, 'Pending', 'In Progress', 'Production started on factory line');
      }

      if (order.status === 'Completed') {
        insertHistoryStmt.run(newOrderId, 'Pending', 'In Progress', 'Production started on factory line');
        insertHistoryStmt.run(newOrderId, 'In Progress', 'Completed', 'Quality check passed and batch completed');
      }
    }
  });

  insertAll(sampleOrders);

  return {
    seeded: true,
    insertedCount: sampleOrders.length,
  };
}

// Runs as a standalone CLI script only when executed via "npm run seed"
if (require.main === module) {
  const db = createDatabaseConnection();
  const result = seedIfEmpty(db);

  if (!result.seeded) {
    console.log(`Database already has ${result.existingCount} production orders. Skipping seed.`);
  } else {
    const finalOrders = db.prepare('SELECT order_code, product_name, quantity, status, due_date FROM production_orders').all();
    console.log(`Seed complete! Added ${finalOrders.length} production orders:`);
    console.table(finalOrders);
  }

  db.close();
}

module.exports = {
  seedIfEmpty,
};