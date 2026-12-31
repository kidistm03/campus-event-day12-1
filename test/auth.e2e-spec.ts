import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';

describe('Authentication API (e2e)', () => {
  let app: INestApplication<App>;

  const testUser = {
    email: 'auth-test@example.com',
    password: 'Student123',
  };

  beforeEach(async () => {
    const moduleFixture: TestingModule =
      await Test.createTestingModule({
        imports: [AppModule],
      }).compile();

    app = moduleFixture.createNestApplication();

    app.setGlobalPrefix('api');

    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
      }),
    );

    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  // Register a user and return the response.
  const registerUser = () => {
    return request(app.getHttpServer())
      .post('/api/auth/register')
      .send(testUser);
  };

  // Register and login to get an access token.
  const getAccessToken = async () => {
    await registerUser().expect(201);

    const response = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send(testUser)
      .expect(200);

    return response.body.accessToken;
  };

  // 1. Successful registration
  it('POST /api/auth/register - should register a user', async () => {
    const response = await registerUser().expect(201);

    expect(response.body.email).toBe(testUser.email);
    expect(response.body.roles).toContain('user');

    expect(response.body.passwordHash).toBeUndefined();
    expect(response.body.refreshHash).toBeUndefined();
  });

  // 2. Duplicate email
  it('POST /api/auth/register - should reject duplicate email', async () => {
    await registerUser().expect(201);

    await registerUser().expect(409);
  });

  // 3. Invalid registration data
  it('POST /api/auth/register - should reject invalid data', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        email: 'invalid-email',
        password: '123',
      })
      .expect(400);
  });

  // 4. Client must not assign privileged roles
  it('POST /api/auth/register - should not allow client to assign roles', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        ...testUser,
        roles: ['admin'],
      })
      .expect(201);

    expect(response.body.roles).toEqual(['user']);
  });

  // 5. Successful login
  it('POST /api/auth/login - should return access and refresh tokens', async () => {
    await registerUser().expect(201);

    const response = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send(testUser)
      .expect(200);

    expect(response.body.accessToken).toBeDefined();
    expect(response.body.refreshToken).toBeDefined();
    expect(response.body.user.email).toBe(testUser.email);
  });

  // 6. Wrong password
  it('POST /api/auth/login - should reject wrong password', async () => {
    await registerUser().expect(201);

    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({
        email: testUser.email,
        password: 'WrongPassword123',
      })
      .expect(401);
  });

  // 7. Access profile without token
  it('GET /api/auth/me - should reject missing access token', async () => {
    await request(app.getHttpServer())
      .get('/api/auth/me')
      .expect(401);
  });

  // 8. Access profile with valid token
  it('GET /api/auth/me - should return user profile', async () => {
    const accessToken = await getAccessToken();

    const response = await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    expect(response.body.email).toBe(testUser.email);
    expect(response.body.roles).toContain('user');
  });

  // 9. Reject tampered access token
  it('GET /api/auth/me - should reject tampered token', async () => {
    const accessToken = await getAccessToken();

    await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${accessToken}tampered`)
      .expect(401);
  });

  // 10. Refresh token rotation
  it('POST /api/auth/refresh - should rotate refresh token', async () => {
    await registerUser().expect(201);

    const loginResponse = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send(testUser)
      .expect(200);

    const oldRefreshToken = loginResponse.body.refreshToken;

    const refreshResponse = await request(app.getHttpServer())
      .post('/api/auth/refresh')
      .send({ refreshToken: oldRefreshToken })
      .expect(200);

    expect(refreshResponse.body.accessToken).toBeDefined();
    expect(refreshResponse.body.refreshToken).toBeDefined();
    expect(refreshResponse.body.refreshToken).not.toBe(oldRefreshToken);

    // The old refresh token must no longer work.
    await request(app.getHttpServer())
      .post('/api/auth/refresh')
      .send({ refreshToken: oldRefreshToken })
      .expect(401);
  });

  // 11. Logout
  it('POST /api/auth/logout - should invalidate refresh token', async () => {
    await registerUser().expect(201);

    const loginResponse = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send(testUser)
      .expect(200);

    const accessToken = loginResponse.body.accessToken;
    const refreshToken = loginResponse.body.refreshToken;

    await request(app.getHttpServer())
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/auth/refresh')
      .send({ refreshToken })
      .expect(401);
  });
});
