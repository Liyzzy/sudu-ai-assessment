const request = require('supertest');
const { createDatabaseConnection } = require('../src/config/database');
const { createApp } = require('../src/app');

describe('Production Orders REST API & JWT Auth', function () {
  let db;
  let app;
  let authToken;

  beforeEach(async function () {
    db = createDatabaseConnection(':memory:');
    app = createApp(db);

    // Log in with the demo manager account to get a valid JWT for order tests
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'manager@sudu.ai',
        password: 'sudu2026',
      });

    authToken = loginRes.body.token;
  });

  afterEach(function () {
    if (db) {
      db.close();
    }
  });

  test('GET /api/orders rejects requests without a valid JWT token (401)', async function () {
    const noTokenRes = await request(app).get('/api/orders');
    expect(noTokenRes.status).toBe(401);

    const fakeTokenRes = await request(app)
      .get('/api/orders')
      .set('Authorization', 'Bearer fake-invalid-token');

    expect(fakeTokenRes.status).toBe(401);
  });

  test('POST /api/auth/login rejects wrong password and succeeds with valid credentials', async function () {
    const badLogin = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'manager@sudu.ai',
        password: 'wrong-password',
      });

    expect(badLogin.status).toBe(401);

    const goodLogin = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'manager@sudu.ai',
        password: 'sudu2026',
      });

    expect(goodLogin.status).toBe(200);
    expect(typeof goodLogin.body.token).toBe('string');
    expect(goodLogin.body.user.email).toBe('manager@sudu.ai');
  });

  test('POST /api/orders creates a new production order with priority score and history', async function () {
    const response = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        product_name: 'Industrial Servo Motor',
        quantity: 600,
        due_date: '2026-12-15',
      });

    expect(response.status).toBe(201);
    expect(response.body.data.id).toBe(1);
    expect(response.body.data.order_code).toMatch(/^PO-\d{4}-001$/);
    expect(response.body.data.product_name).toBe('Industrial Servo Motor');
    expect(response.body.data.quantity).toBe(600);
    expect(response.body.data.status).toBe('Pending');
    expect(typeof response.body.data.priority_score).toBe('number');

    const historyResponse = await request(app)
      .get('/api/orders/1/history')
      .set('Authorization', `Bearer ${authToken}`);

    expect(historyResponse.status).toBe(200);
    expect(historyResponse.body.data.length).toBe(1);
    expect(historyResponse.body.data[0].new_status).toBe('Pending');
  });

  test('POST /api/orders returns 400 when validation fails', async function () {
    const response = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        product_name: '',
        quantity: 0,
        due_date: 'not-a-date',
      });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe('Validation failed.');
    expect(response.body.details.length).toBe(3);
  });

  test('GET /api/orders returns list with pagination, summary, and search filter', async function () {
    await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        product_name: 'CNC Aluminum Frame',
        quantity: 400,
        due_date: '2026-12-12',
      });

    await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        product_name: 'Hydraulic Pump Core',
        quantity: 100,
        due_date: '2026-12-22',
      });

    const allResponse = await request(app)
      .get('/api/orders')
      .set('Authorization', `Bearer ${authToken}`);

    expect(allResponse.status).toBe(200);
    expect(allResponse.body.data.length).toBe(2);
    expect(allResponse.body.summary.total).toBe(2);
    expect(allResponse.body.summary.pending).toBe(2);
    expect(allResponse.body.recommendedNextOrder).not.toBeNull();

    const searchResponse = await request(app)
      .get('/api/orders?search=hydraulic')
      .set('Authorization', `Bearer ${authToken}`);

    expect(searchResponse.status).toBe(200);
    expect(searchResponse.body.data.length).toBe(1);
    expect(searchResponse.body.data[0].product_name).toBe('Hydraulic Pump Core');
  });

  test('PATCH /api/orders/:id updates status, logs history, and blocks invalid transitions', async function () {
    await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        product_name: 'Precision PCB Module',
        quantity: 300,
        due_date: '2026-12-14',
      });

    const invalidPatch = await request(app)
      .patch('/api/orders/1')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ status: 'Completed' });

    expect(invalidPatch.status).toBe(400);

    const validPatch = await request(app)
      .patch('/api/orders/1')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ status: 'In Progress' });

    expect(validPatch.status).toBe(200);
    expect(validPatch.body.data.status).toBe('In Progress');
    expect(validPatch.body.data.started_at).not.toBeNull();

    const historyResponse = await request(app)
      .get('/api/orders/1/history')
      .set('Authorization', `Bearer ${authToken}`);

    expect(historyResponse.body.data.length).toBe(2);
    expect(historyResponse.body.data[0].previous_status).toBe('Pending');
    expect(historyResponse.body.data[0].new_status).toBe('In Progress');

    const missingResponse = await request(app)
      .patch('/api/orders/999')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ status: 'In Progress' });

    expect(missingResponse.status).toBe(404);
  });
});