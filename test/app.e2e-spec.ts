
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';

// Define the structure of an event returned by the API.
interface EventResponse {
  id: string;
  title: string;
  description: string;
  location: string;
  eventDate: string;
  category: string;
  isPublished: boolean;
}

describe('Campus Events API (e2e)', () => {
  let app: INestApplication<App>;
  let accessToken: string;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();

    app.setGlobalPrefix('api');

    // Apply the same validation used in the real application.
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
      }),
    );

    await app.init();

    // Register a test user.
    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        email: 'student-e2e@example.com',
        password: 'Student123',
      })
      .expect(201);

    // Login and obtain an access token.
    const loginResponse = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({
        email: 'student-e2e@example.com',
        password: 'Student123',
      })
      .expect(200);

    accessToken = loginResponse.body.accessToken;
  });

  // Helper for authenticated GET and POST requests.
  const authenticatedRequest = () => ({
    get: (url: string) =>
      request(app.getHttpServer())
        .get(url)
        .set('Authorization', `Bearer ${accessToken}`),

    post: (url: string) =>
      request(app.getHttpServer())
        .post(url)
        .set('Authorization', `Bearer ${accessToken}`),
  });

  afterEach(async () => {
    await app.close();
  });

  // GET all events
  it('GET /api/events - should return all events', () => {
    return authenticatedRequest()
      .get('/api/events')
      .expect(200)
      .expect((response) => {
        expect(response.body.items).toHaveLength(5);
        expect(response.body.total).toBe(5);
      });
  });

  // GET upcoming events
  it('GET /api/events/upcoming - should return upcoming events', () => {
    return authenticatedRequest()
      .get('/api/events/upcoming')
      .expect(200)
      .expect((response) => {
        const events = response.body as EventResponse[];

        expect(events.length).toBeGreaterThan(0);
        expect(
          events.some((event) => event.id === 'evt-105'),
        ).toBe(false);
      });
  });

  // GET one event
  it('GET /api/events/evt-101 - should return one event', () => {
    return authenticatedRequest()
      .get('/api/events/evt-101')
      .expect(200)
      .expect((response) => {
        expect(response.body.id).toBe('evt-101');
        expect(response.body.title).toBe('Technology Conference');
      });
  });

  // GET event that does not exist
  it('GET /api/events/999 - should return 404', () => {
    return authenticatedRequest()
      .get('/api/events/999')
      .expect(404);
  });

  // GET sessions belonging to an event
  it('GET /api/events/evt-101/sessions - should return event sessions', () => {
    return authenticatedRequest()
      .get('/api/events/evt-101/sessions')
      .expect(200)
      .expect((response) => {
        expect(response.body).toHaveLength(2);
      });
  });

  // GET one session
  it('GET /api/events/evt-101/sessions/ses-201 - should return one session', () => {
    return authenticatedRequest()
      .get('/api/events/evt-101/sessions/ses-201')
      .expect(200)
      .expect((response) => {
        expect(response.body.id).toBe('ses-201');
        expect(response.body.title).toBe('Opening Session');
      });
  });

  // GET session that does not exist
  it('GET /api/events/evt-101/sessions/999 - should return 404', () => {
    return authenticatedRequest()
      .get('/api/events/evt-101/sessions/999')
      .expect(404);
  });

  // Filter events by category
  it('GET /api/events?category=technology - should filter by category', () => {
    return authenticatedRequest()
      .get('/api/events?category=technology')
      .expect(200)
      .expect((response) => {
        const events = response.body.items as EventResponse[];

        expect(response.body.total).toBe(3);
        expect(
          events.every((event) => event.category === 'technology'),
        ).toBe(true);
      });
  });

  // Filter events by location
  it('GET /api/events?location=Engineering Block - should filter by location', () => {
    return authenticatedRequest()
      .get('/api/events?location=Engineering%20Block')
      .expect(200)
      .expect((response) => {
        expect(response.body.total).toBe(2);
      });
  });

  // Filter events by publication status
  it('GET /api/events?isPublished=false - should return unpublished events', () => {
    return authenticatedRequest()
      .get('/api/events?isPublished=false')
      .expect(200)
      .expect((response) => {
        expect(response.body.total).toBe(1);
        expect(response.body.items[0].isPublished).toBe(false);
      });
  });

  // Sort events by title
  it('GET /api/events?sortBy=title&order=asc - should sort by title', () => {
    return authenticatedRequest()
      .get('/api/events?sortBy=title&order=asc')
      .expect(200)
      .expect((response) => {
        const events = response.body.items as EventResponse[];
        const titles = events.map((event) => event.title);

        expect(titles).toEqual([...titles].sort());
      });
  });

  // Pagination
  it('GET /api/events?page=2&limit=2 - should return the second page', () => {
    return authenticatedRequest()
      .get('/api/events?page=2&limit=2')
      .expect(200)
      .expect((response) => {
        expect(response.body.items).toHaveLength(2);
        expect(response.body.total).toBe(5);
        expect(response.body.page).toBe(2);
        expect(response.body.limit).toBe(2);
        expect(response.body.totalPages).toBe(3);
      });
  });

  // Invalid query parameter
  it('GET /api/events?page=0 - should return 400', () => {
    return authenticatedRequest()
      .get('/api/events?page=0')
      .expect(400);
  });

  // Create a new event
  it('POST /api/events - should create a new event', () => {
    return authenticatedRequest()
      .post('/api/events')
      .send({
        title: 'Software Engineering Meetup',
        description: 'A meetup for software engineering students',
        location: 'Engineering Block',
        eventDate: '2027-02-10T09:00:00.000Z',
        category: 'technology',
        isPublished: true,
      })
      .expect(201)
      .expect((response) => {
        expect(response.body.id).toBe('evt-106');
        expect(response.body.title).toBe('Software Engineering Meetup');
      });
  });

  // Reject invalid event data
  it('POST /api/events - should return 400 for invalid data', () => {
    return authenticatedRequest()
      .post('/api/events')
      .send({
        title: '',
      })
      .expect(400);
  });
});
