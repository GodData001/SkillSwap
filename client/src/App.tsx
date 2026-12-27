// The page layout and the route table: which URL shows which page.
import { Route, Routes } from "react-router";
import Navbar from "./components/Navbar";
import ProtectedRoute from "./components/ProtectedRoute";
import Browse from "./pages/Browse";
import Home from "./pages/Home";
import Login from "./pages/Login";
import MyRequests from "./pages/MyRequests";
import NotFound from "./pages/NotFound";
import Profile from "./pages/Profile";
import Register from "./pages/Register";
import RequestLesson from "./pages/RequestLesson";
import UserProfile from "./pages/UserProfile";

export default function App() {
  return (
    <>
      <Navbar />
      <main className="container">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/register" element={<Register />} />
          <Route path="/login" element={<Login />} />
          <Route path="/browse" element={<Browse />} />
          <Route path="/users/:id" element={<UserProfile />} />

          {/* These pages need a logged-in user */}
          <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
          <Route path="/request/:skillId" element={<ProtectedRoute><RequestLesson /></ProtectedRoute>} />
          <Route path="/requests" element={<ProtectedRoute><MyRequests /></ProtectedRoute>} />

          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <footer className="footer">SkillSwap - CS412 Final Project</footer>
    </>
  );
}
