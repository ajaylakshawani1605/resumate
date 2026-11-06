# Resumate

A full-stack AI-powered interview preparation and resume optimization app built with a React frontend and Express backend. The platform helps users:

- register and log in securely
- upload a resume PDF
- provide a self-description and job description
- generate an AI-based interview report
- view saved interview reports
- generate a polished resume PDF from the report data

This repository is organized as a monorepo with separate frontend and backend apps.

## Tech Stack

Frontend
- React
- Vite
- React Router
- Axios
- Sass

Backend
- Node.js
- Express
- MongoDB with Mongoose
- JWT-based authentication
- Cookie-based session handling
- Multer for file uploads
- Google GenAI for AI-powered report generation
- pdf-parse and Puppeteer for PDF processing

## Project Structure

```text
resumate/
├── Backend/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middlewares/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── app.js
│   │   └── ...
│   ├── server.js
│   ├── package.json
│   └── package-lock.json
├── Frontend/
│   ├── src/
│   ├── public/
│   ├── package.json
│   ├── vite.config.js
│   └── ...
├── .gitignore
└── README.md
```

## Features

- User registration and login
- JWT authentication with cookies
- Resume upload and PDF extraction
- AI-generated interview analysis using job description and self-description
- Interview report storage in MongoDB
- Fetch single or all interview reports
- resume PDF generation based on saved report data

## Backend API

The backend runs on port 3000 and exposes auth and interview routes under `/api`.

### Authentication

- `POST /api/auth/register`
  - Register a new account
  - Body:
    ```json
    {
      "username": "john",
      "email": "john@example.com",
      "password": "secret123"
    }
    ```

- `POST /api/auth/login`
  - Log in a user
  - Body:
    ```json
    {
      "email": "john@example.com",
      "password": "secret123"
    }
    ```

- `GET /api/auth/logout`
  - Log out and invalidate the token

- `GET /api/auth/get-me`
  - Returns the current logged-in user details

### Interview Routes

- `POST /api/interview/`
  - Generates an interview report
  - Requires authentication
  - Accepts a resume PDF via `resume` (maximum 3 MB), a self-description, or both
  - Body includes:
    ```json
    {
      "selfDescription": "I am a backend developer...",
      "jobDescription": "Looking for a JavaScript engineer..."
    }
    ```

- `GET /api/interview/report/:interviewId`
  - Fetch a specific report by id

- `GET /api/interview/`
  - Fetch all reports for the logged-in user

- `POST /api/interview/resume/pdf/:interviewReportId`
  - Generates a resume PDF for a saved interview report

## Environment Variables

Create a `.env` file inside the `Backend` folder with the required configuration:

```env
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
GOOGLE_GENAI_API_KEY=your_google_genai_api_key
```

The frontend is configured to communicate with the backend through `http://localhost:3000`, and the backend allows CORS from `http://localhost:5173`.

## Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/ajaylakshawani1605/resumate.git
cd resumate
```

### 2. Install backend dependencies

```bash
cd Backend
npm install
```

### 3. Configure environment variables

Copy `Backend/.env.example` to `Backend/.env` and fill in your MongoDB connection string, JWT secret, and Google GenAI API key. Keep `.env` local; it is excluded from Git.

### 4. Start the backend

```bash
npm run dev
```

The backend will run on:

```text
http://localhost:3000
```

### 5. Install frontend dependencies

```bash
cd ../Frontend
npm install
```

### 6. Start the frontend

```bash
npm run dev
```

The frontend will run on:

```text
http://localhost:5173
```

## Notes

- Run backend regression checks with `npm test` in `Backend`.
- Run frontend checks with `npm run lint` and `npm run build` in `Frontend`.

- The app uses MongoDB for persistent user and interview report data.
- The backend uses Google GenAI and PDF processing libraries to generate interview insights and resume output.
- The frontend is a React + Vite app and is intended to work with the Express API located in the `Backend` folder.

## License

This project is licensed under the ISC License.
