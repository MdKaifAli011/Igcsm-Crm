# IGCSM CRM Backend

JavaScript REST API using Node.js, Express 5, MongoDB, and Mongoose. The backend currently contains only authentication and user account functionality. Code is grouped by layer: models in `models/`, routes in `routes/`, controllers in `controllers/`, and business logic in `services/`.

## Start

1. Use Node.js 20 or newer and a local or hosted MongoDB database.
2. Copy `.env.example` to `.env`; set `MONGODB_URI` and a private `JWT_SECRET` with at least 32 characters.
3. Run `npm install`.
4. Set `ADMIN_PASSWORD` in `.env` to a strong password of at least 12 characters, then run `npm run seed:admin` once.
5. Run `npm run dev` for development or `npm start` to start the API.

The API listens on port 5000 by default. Configure `FRONTEND_ORIGIN` for the frontend URL. `GET /api/health` is the health endpoint.

## API

All application routes use the `/api/v1` prefix.

- `POST /auth/register`, `POST /auth/login`
- `GET /users/me`, `PATCH /users/me`

Protected routes require `Authorization: Bearer <accessToken>`. Add CRM modules later as the frontend pages are built.
