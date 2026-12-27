// Register: create an account. New accounts start with 3 free credits.
import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { errorMessage } from "../api";
import { useAuth } from "../AuthContext";
import { ErrorMessage } from "../components/Message";

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  // Controlled inputs: React state is the single source of truth for each field.
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [contact, setContact] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  /** Check the form in the browser first (the server checks again, never trust the client). */
  function validate(): string {
    if (name.trim().length < 2) return "Please enter your name (at least 2 characters).";
    if (!/^[A-Za-z0-9_]{3,20}$/.test(username.trim())) return "Username must be 3 to 20 letters, numbers or _.";
    if (password.length < 8) return "Password must be at least 8 characters.";
    if (contact.trim().length < 3) return "Please add a way to contact you.";
    return "";
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault(); // stop the browser from reloading the page
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      await register(name.trim(), username.trim(), password, contact.trim());
      navigate("/profile");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="form-page">
      <h1>Create your account</h1>
      <p className="muted">You will start with 3 free time credits.</p>
      <form className="card form" onSubmit={handleSubmit} noValidate>
        <label>
          Name
          <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
        </label>
        <label>
          Username
          <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoCapitalize="none" />
          <small className="muted">3 to 20 letters, numbers or _. Must be unique.</small>
        </label>
        <label>
          Password
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
          <small className="muted">At least 8 characters.</small>
        </label>
        <label>
          Contact info
          <input value={contact} maxLength={100} placeholder="e.g. Instagram or phone number" onChange={(e) => setContact(e.target.value)} />
          <small className="muted">Only shown to the other person when a lesson is accepted.</small>
        </label>
        {error && <ErrorMessage message={error} />}
        <button className="btn" disabled={submitting}>{submitting ? "Creating..." : "Sign up"}</button>
      </form>
      <p>Already have an account? <Link to="/login">Log in</Link></p>
    </div>
  );
}
