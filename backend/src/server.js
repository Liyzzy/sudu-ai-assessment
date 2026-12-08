const { getDatabase } = require('./config/database');
const { seedIfEmpty } = require('./config/seed');
const { createApp } = require('./app');

let port = 3001;
if (process.env.PORT) {
  port = Number(process.env.PORT);
}

const db = getDatabase();
const seedResult = seedIfEmpty(db);

if (seedResult.seeded) {
  console.log(`Database was empty — auto-seeded ${seedResult.insertedCount} sample orders.`);
}

const app = createApp(db);

app.listen(port, function () {
  console.log(`SuDu Production Order API is running on http://localhost:${port}`);
});