# Team Task Manager MERN

A full-stack Team Task Manager built with MongoDB, Express.js, React, Node.js, and Tailwind CSS.

## Features

- JWT signup/login with hashed passwords
- Role-based access control for Admin and Member users
- Project creation and team membership management
- Task creation, assignment, status updates, due dates, and priorities
- Member-only task status updates
- Dashboard metrics for total, completed, pending, and overdue tasks
- Kanban board with Todo, In Progress, and Done columns
- Filters by project, status, and user

## Folder Structure

- `server/` - Express REST API and MongoDB schemas
- `client/` - React + Vite + Tailwind frontend

## Run Locally

1. Start MongoDB locally, or use MongoDB Atlas.

2. Install and run the backend:

```bash
cd server
copy .env.example .env
npm install
npm run dev
```

Backend runs on `http://localhost:5000`.

3. Install and run the frontend in another terminal:

```bash
cd client
copy .env.example .env
npm install
npm run dev
```

Frontend runs on `http://localhost:5173`.

## First Use

1. Create an Admin account from the signup screen.
2. Create Member accounts.
3. Login as Admin, create projects, add members, and assign tasks.
4. Login as a Member to view assigned tasks and update task status only.

## API Base URL

`http://localhost:5000/api`
