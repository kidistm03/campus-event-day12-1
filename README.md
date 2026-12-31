# Campus Events API – Day 12

A RESTful API built with NestJS and TypeScript for managing campus events and sessions. This version implements JWT authentication and protected API endpoints.

## 1. Technologies Used

* NestJS
* TypeScript
* Node.js
* Passport.js
* JWT (JSON Web Tokens)
* Argon2
* class-validator
* class-transformer
* Swagger
* Jest

## 2. Project Features

* Request Logger Middleware
* Response Time Interceptor
* DTO validation using ValidationPipe
* JWT authentication
* Password hashing with Argon2
* Access and refresh tokens
* Protected routes using Passport JWT Guard
* Refresh token rotation
* Logout and refresh-token invalidation
* Swagger API documentation

## 3. Installation and Setup

### Requirements

* Node.js
* npm
* Git

### Clone the repository

```bash
git clone https://github.com/kidistm03/campus-event-day12-1.git
cd "Campus Events API – Day 12"
```

### Install dependencies

```bash
npm install
```

### Configure environment variables

Create a `.env` file in the project root:

```env
JWT_ACCESS_SECRET=your_access_secret
JWT_REFRESH_SECRET=your_refresh_secret
```
The `.env.example` file provides the required variable names.

### Start the development server

```bash
npm run start:dev
```

API base URL:

```text
http://localhost:3000/api
```

Swagger documentation:

```text
http://localhost:3000/api/docs
```

## 4. Authentication Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| POST | `/api/auth/register` | Register a new user |
| POST | `/api/auth/login` | Log in and receive tokens |
| POST | `/api/auth/refresh` | Refresh access and refresh tokens |
| GET | `/api/auth/me` | Get authenticated user profile |
| POST | `/api/auth/logout` | Log out and invalidate refresh token |

### Register

`POST /api/auth/register`

Request body:

```json
{
  "email": "student@example.com",
  "password": "password123"
}
```

* Email must be valid.
* Password must contain 8–64 characters.
* Passwords are hashed using Argon2.
* Duplicate email addresses return `409 Conflict`.
* The response does not expose password hashes.
* Users receive the default `user` role.

### Login

`POST /api/auth/login`

Request body:

```json
{
  "email": "student@example.com",
  "password": "password123"
}
```

Successful login returns:

* User information
* Access token
* Refresh token

Invalid credentials return `401 Unauthorized`.

## 5. JWT Token Flow

### Access Token

* Expires after 15 minutes.
* Contains the user's ID, email, and roles.
* Used to access protected endpoints.
* Sent using the Authorization Bearer header.

Example:

```text
Authorization: Bearer YOUR_ACCESS_TOKEN
```

### Refresh Token

* Expires after 7 days.
* Uses a separate JWT secret.
* Only its Argon2 hash is stored.
* Used to obtain a new access and refresh token pair.
* The previous refresh token becomes invalid after rotation.

### Get Current User

`GET /api/auth/me`

Requires a valid access token.

### Refresh Tokens

`POST /api/auth/refresh`

Request body:

```json
{
  "refreshToken": "YOUR_REFRESH_TOKEN"
}
```

A successful refresh returns a new token pair.

### Logout

`POST /api/auth/logout`

Requires a valid access token.

Logout clears the stored refresh-token hash. The existing access token remains valid until it expires.

## 6. Event Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| GET | `/api/events` | Get all events |
| GET | `/api/events/upcoming` | Get upcoming events |
| GET | `/api/events/:id` | Get one event |
| POST | `/api/events` | Create an event |
| GET | `/api/events/:id/sessions` | Get event sessions |
| GET | `/api/events/:id/sessions/:sessionId` | Get one session |

Protected event endpoints require a valid access token.

Event query parameters include:

* `category`
* `location`
* `isPublished`
* `sortBy`
* `order`
* `page`
* `limit`

Example:

```text
GET /api/events?category=technology&page=1&limit=5
```

## 7. Data Storage Limitation

This project uses in-memory storage for users, refresh-token hashes, events, and sessions.

Data is temporary and is lost when the application restarts. A persistent database is not yet implemented.

## 8. Testing

Run all tests:

```bash
npm test -- --runInBand
```

Build the project:

```bash
npm run build
```

The authentication and event API tests cover registration, validation, login, protected routes, token verification, refresh-token rotation, and logout.

## 9. Security Notes

* Passwords are hashed using Argon2.
* Access and refresh tokens use separate secrets.
* JWT signature and expiration are verified.
* Refresh tokens are stored as hashes.
* Client-supplied roles cannot grant administrator privileges.
* Environment secrets must not be committed to GitHub.

## 10. Learning Outcomes

After completing this project, I practiced how to:

* Implement JWT authentication in NestJS.
* Hash passwords using Argon2.
* Generate and verify access and refresh tokens.
* Protect endpoints using Passport JWT Strategy and Guards.
* Implement refresh-token rotation.
* Implement logout and token invalidation.
* Validate request data using DTOs.
* Test authentication flows using Jest.
* Document APIs using Swagger.
