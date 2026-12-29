# Task 3 — Project Management Tool

A Trello-inspired collaborative workspace. Create projects, add registered teammates, create and assign tasks, set due dates, move tasks across To do / In progress / Done, and comment on tasks. Server-Sent Events (SSE) broadcasts live board changes to connected members.

## Run
```bash
npm install
npm start
```
Open http://localhost:3002. A local JSON data file is initialized automatically.

## API
- POST /api/auth/register and /api/auth/login
- GET /api/projects and POST /api/projects
- POST /api/projects/:id/members
- POST /api/projects/:id/tasks
- PATCH /api/tasks/:id
- POST /api/tasks/:id/comments
- GET /api/events (SSE)

Invitees must register before being added. Demo persistence uses a JSON file and in-memory sessions; use a production database and persistent session store before deployment.
