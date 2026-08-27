const request = require('supertest');
const { createApp } = require('../src/app');
const { pool } = require('../src/db/pool');

const app = createApp();

describe('Auth', () => {
  const testEmail = `auth-test-${Date.now()}@example.com`;

  afterAll(async () => {
    await pool.query('DELETE FROM carts WHERE user_id IN (SELECT id FROM users WHERE email = $1)', [testEmail]);
    await pool.query('DELETE FROM users WHERE email = $1', [testEmail]);
    await pool.end();
  });

  test('registers a new customer', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Test User', email: testEmail, password: 'Password123!' });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.role).toBe('customer');
    expect(res.body.data.token).toBeDefined();
  });

  test('rejects duplicate registration', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Test User', email: testEmail, password: 'Password123!' });

    expect(res.status).toBe(409);
    expect(res.body.code).toBe('EMAIL_IN_USE');
  });

  test('logs in with correct credentials', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: testEmail, password: 'Password123!' });

    expect(res.status).toBe(200);
    expect(res.body.data.token).toBeDefined();
  });

  test('rejects invalid credentials', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: testEmail, password: 'WrongPassword!' });

    expect(res.status).toBe(401);
    expect(res.body.code).toBe('INVALID_CREDENTIALS');
  });

  test('blocks access to a protected route without a token', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  test('allows access to a protected route with a valid token', async () => {
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: testEmail, password: 'Password123!' });

    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${login.body.data.token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.user.email).toBe(testEmail);
  });

  test('rejects a role-protected admin route for a customer token', async () => {
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: testEmail, password: 'Password123!' });

    const res = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${login.body.data.token}`);

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('FORBIDDEN');
  });
});
