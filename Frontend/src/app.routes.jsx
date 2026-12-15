import { createBrowserRouter } from "react-router";
import Login from "./features/auth/pages/Login";
import Register from "./features/auth/pages/Register";
import Protected from "./features/auth/components/Protected";
import InterviewHome from "./features/interview/pages/Home";
import Interview from "./features/interview/pages/Interview";
import AppShell from "./components/AppShell";
import Help from "./pages/Help";
import NotFound from "./pages/NotFound";
import Profile from "./features/career/Profile";
import Resumes from "./features/career/Resumes";
import Learning from "./features/career/Learning";
import Jobs from "./features/career/Jobs";
import ResumeTailor from "./features/career/ResumeTailor";
import "./features/career/career.scss";


export const router = createBrowserRouter([
    {
        path: "/login",
        element: <Login />
    },
    {
        path: "/register",
        element: <Register />
    },
    {
        element: <Protected><AppShell /></Protected>,
        children: [
            { path: "/career/profile", element: <Profile /> },
            { path: "/career/resumes", element: <Resumes /> },
            { path: "/career/learning", element: <Learning /> },
            { path: "/career/jobs", element: <Jobs /> },
            { path: "/", element: <ResumeTailor /> },
            { path: "/interview-plan", element: <InterviewHome /> },
            { path: "/interview/:interviewId", element: <Interview /> },
        ]
    },
    {
        path: "/help",
        element: <Help />
    },
    { path: "*", element: <NotFound /> }
])
