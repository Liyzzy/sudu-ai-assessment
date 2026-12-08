const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');

// Default file location for SQLite database
const defaultDBPath = path.join(__dirname, '..', '..', 'data', 'production.db');

// We keep one shared database connection while the server runs
let sharedDb = null;


// Opens a SQLite database and creates all tables and indexes if they do not exist.
// Accepts a custom dbPath (like ':memory:') so our unit tests can run safely
function createDatabaseConnection(dbPath) {
  let targetPath = dbPath;

  if (!targetPath) {
    targetPath = defaultDBPath;
  }

  if (targetPath !== ':memory:') {
    const folderPath = path.dirname(targetPath);

    if (!fs.existsSync(folderPath)) {
      fs.mkdirSync(folderPath, { recursive: true });
    }
  }

  const db = new Database(targetPath);

  db.pragma('foreign_keys = ON');

  if (targetPath !== ':memory:') {
    db.pragma('journal_mode = WAL');
  }

  initializeSchema(db);

  return db;
}

// Runs the SQL commands to create our two tables and three indexes.
function initializeSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS production_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_code TEXT NOT NULL UNIQUE,
      product_name TEXT NOT NULL,
      quantity INTEGER NOT NULL CHECK (quantity > 0),
      status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'In Progress', 'Completed')),
      due_date TEXT NOT NULL,
      started_at TEXT,
      completed_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS order_status_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      previous_status TEXT,
      new_status TEXT NOT NULL,
      note TEXT,
      changed_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (order_id) REFERENCES production_orders(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_orders_status
      ON production_orders(status);

    CREATE INDEX IF NOT EXISTS idx_orders_due_date
      ON production_orders(due_date);

    CREATE INDEX IF NOT EXISTS idx_history_order_id
      ON order_status_history(order_id);
  `);
}

// Returns the shared database connection for the running app.
function getDatabase() {
  if (!sharedDb) {
    sharedDb = createDatabaseConnection(process.env.DB_PATH);
  }

  return sharedDb;
}

module.exports = {
  createDatabaseConnection,
  getDatabase,
};