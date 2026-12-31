# DevConnect 🚀

**A Full-Stack Developer Collaboration and Project Management Platform**

DevConnect is a full-stack web application designed to help development teams collaborate, manage projects, organize tasks, and communicate in real time through a centralized workspace.

## ✨ Features

- **User Authentication** – Secure user registration and login using JWT authentication.
- **Workspace Management** – Create and manage team workspaces.
- **Team Collaboration** – Add members and manage workspace roles.
- **Project Management** – Create, organize, and track projects.
- **Task Management** – Create tasks, assign members, and manage task priorities and statuses.
- **Real-Time Messaging** – Communicate with workspace members using Socket.IO.
- **Database Integration** – Store application data using PostgreSQL and Prisma ORM.
- **Responsive Interface** – User-friendly interface built with React and Tailwind CSS.

## 🛠️ Tech Stack

### Frontend
- React 19
- TypeScript
- Tailwind CSS
- React Router
- Lucide React
- Socket.IO Client
- Vite

### Backend
- Node.js
- Express.js
- JavaScript
- Socket.IO
- JWT Authentication
- bcryptjs
- Zod

### Database
- PostgreSQL
- Prisma ORM

### Development Tools
- Visual Studio Code
- Git and GitHub
- Postman

## 📁 Project Structure

```text
DevConnect/
│
├── backend/
│   ├── prisma/
│   │   ├── migrations/
│   │   └── schema.prisma
│   ├── src/
│   │   ├── config/
│   │   ├── middleware/
│   │   ├── routes/
│   │   └── server.js
│   ├── .env
│   └── package.json
│
├── frontend/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── pages/
│   │   └── socket.ts
│   ├── .env
│   └── package.json
│
└── README.md
```

## ⚙️ Installation and Setup

### 1. Clone the repository

```bash
git clone https://github.com/himmatsingh-1/DevConnect.git
cd DevConnect
```

### 2. Backend Setup

```bash
cd backend
npm install
```

Create a `.env` file inside the backend folder:

```env
PORT=5000
DATABASE_URL="your_postgresql_connection_url"
JWT_SECRET="your_secret_key"
CLIENT_URL=http://localhost:5173
```

Replace the database URL and JWT secret with your own values.

Generate Prisma Client and apply database migrations:

```bash
npx prisma generate
npx prisma migrate deploy
```

Start the backend:

```bash
npm run dev
```

Backend runs at:

`http://localhost:5000`

### 3. Frontend Setup

Open another terminal:

```bash
cd frontend
npm install
```

Create a `.env` file inside the frontend folder:

```env
VITE_API_URL=http://localhost:5000/api
VITE_SOCKET_URL=http://localhost:5000
```

Start the frontend:

```bash
npm run dev
```

Frontend runs at:

`http://localhost:5173`

## 🗄️ Database

DevConnect uses PostgreSQL with Prisma ORM.

The Prisma schema defines the following main models:

- User
- Workspace
- WorkspaceMember
- Project
- Task
- Message

Database migrations are maintained in the `backend/prisma/migrations` directory.

## 🔐 Security

- JWT-based authentication.
- Password hashing with bcryptjs.
- Protected API routes.
- Workspace membership verification.
- Environment variables for sensitive configuration.

## 📸 Screenshots

Screenshots of the application will be added here.

## 👨‍💻 Author

**Himmat Singh**

- GitHub: [himmatsingh-1](https://github.com/himmatsingh-1)
- LinkedIn: [Himmat Singh](https://www.linkedin.com/in/himmat-singh-737b00300/)

## 📄 License

This project is developed for educational and portfolio purposes.