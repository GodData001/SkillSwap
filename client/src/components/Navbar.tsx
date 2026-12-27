// Top navigation bar. Shows different links for visitors and logged-in users.
import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router";
import { useAuth } from "../AuthContext";

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false); // mobile menu open/closed

  function handleLogout() {
    logout();
    setOpen(false);
    navigate("/");
  }

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link to="/" className="brand" onClick={() => setOpen(false)}>
          SkillSwap
        </Link>
        <button className="menu-toggle" aria-label="Toggle menu" aria-expanded={open} onClick={() => setOpen(!open)}>
          Menu
        </button>
        <nav className={open ? "nav-links open" : "nav-links"} onClick={() => setOpen(false)}>
          <NavLink to="/browse">Browse skills</NavLink>
          {user ? (
            <>
              <NavLink to="/requests">My requests</NavLink>
              <NavLink to="/profile">
                {user.name.split(" ")[0]} <span className="credit-pill">{user.credits} credits</span>
              </NavLink>
              <button className="link-button" onClick={handleLogout}>
                Log out
              </button>
            </>
          ) : (
            <>
              <NavLink to="/login">Log in</NavLink>
              <NavLink to="/register" className="btn btn-small">
                Sign up
              </NavLink>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
