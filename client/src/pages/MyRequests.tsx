// My Requests: lessons I asked for (outgoing) and lessons others asked me for (incoming).
import { useCallback, useEffect, useState } from "react";
import { Link, useLocation } from "react-router";
import { api, errorMessage } from "../api";
import { useAuth } from "../AuthContext";
import { ErrorMessage, Loading } from "../components/Message";
import StatusBadge from "../components/StatusBadge";
import type { LessonRequest } from "../types";

type Tab = "incoming" | "outgoing";
type Action = "accept" | "decline" | "cancel" | "keep" | "taught" | "dispute" | "complete";

/** The server sends UTC times like "2026-01-31 14:00:00". Show them in the user's own time zone. */
function formatTime(utc: string): string {
  return new Date(utc.replace(" ", "T") + "Z").toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
}

export default function MyRequests() {
  const { refreshUser } = useAuth();
  // RequestLesson passes { tab: "outgoing" } after sending a request. Otherwise start on "incoming".
  const location = useLocation();
  const [tab, setTab] = useState<Tab>((location.state as { tab?: Tab } | null)?.tab ?? "incoming");
  const [incoming, setIncoming] = useState<LessonRequest[]>([]);
  const [outgoing, setOutgoing] = useState<LessonRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // State for the "complete lesson" form of ONE request at a time.
  const [completingId, setCompletingId] = useState<number | null>(null);
  const [rating, setRating] = useState("5");
  const [review, setReview] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await api<{ incoming: LessonRequest[]; outgoing: LessonRequest[] }>("/requests");
      setIncoming(data.incoming);
      setOutgoing(data.outgoing);
      setError("");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  /** Send an action to the server, then reload the lists and the credit balance. */
  async function act(id: number, action: Action, extra: Record<string, unknown> = {}) {
    try {
      await api(`/requests/${id}`, { method: "PATCH", body: { action, ...extra } });
      setCompletingId(null);
      setReview("");
      setRating("5");
      await Promise.all([load(), refreshUser()]);
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  function dispute(id: number) {
    if (window.confirm("Tell the teacher this lesson did not happen? You cannot undo this.")) act(id, "dispute");
  }

  if (loading) return <Loading />;
  const list = tab === "incoming" ? incoming : outgoing;
  const pendingIncoming = incoming.filter((r) => r.status === "pending").length;

  return (
    <>
      <h1>My requests</h1>
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === "incoming"} className={tab === "incoming" ? "active" : ""} onClick={() => setTab("incoming")}>
          Incoming (I teach){pendingIncoming > 0 && <span className="credit-pill">{pendingIncoming} new</span>}
        </button>
        <button role="tab" aria-selected={tab === "outgoing"} className={tab === "outgoing" ? "active" : ""} onClick={() => setTab("outgoing")}>
          Outgoing (I learn)
        </button>
      </div>

      {error && <ErrorMessage message={error} />}
      {list.length === 0 && (
        <p className="muted">
          {tab === "incoming" ? "Nobody has requested a lesson from you yet." : <>You have not requested a lesson yet. <Link to="/browse">Browse skills</Link></>}
        </p>
      )}

      <ul className="list">
        {list.map((r) => (
          <li key={r.id} className="card">
            <div className="row">
              <div>
                <strong>{r.skillTitle}</strong>{" "}
                <StatusBadge status={r.status} />
                <p className="muted">
                  {tab === "incoming" ? <>From <Link to={`/users/${r.learnerId}`}>{r.learnerName}</Link></> : <>Teacher: <Link to={`/users/${r.teacherId}`}>{r.teacherName}</Link></>}
                  {r.proposedTime && <> · {r.proposedTime}</>}
                </p>
                {r.message && <p>“{r.message}”</p>}
                {r.status === "accepted" && (
                  <p>
                    <strong>Contact {tab === "incoming" ? r.learnerName : r.teacherName}:</strong>{" "}
                    {(tab === "incoming" ? r.learnerContact : r.teacherContact) || "no contact info added yet"}
                  </p>
                )}
                {r.status === "completed" && r.rating !== null && <p className="stars">{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)} {r.review}</p>}
              </div>

              <div className="card-actions">
                {/* Teacher answers a pending request */}
                {tab === "incoming" && r.status === "pending" && (
                  <>
                    <button className="btn btn-small" onClick={() => act(r.id, "accept")}>Accept</button>
                    <button className="btn btn-outline btn-small" onClick={() => act(r.id, "decline")}>Decline</button>
                  </>
                )}
                {tab === "incoming" && r.status === "accepted" && r.cancelRequested === 0 && (
                  <>
                    {r.disputed === 1 ? (
                      <small className="muted">{r.learnerName} says this lesson did not happen. Contact them, or cancel the lesson.</small>
                    ) : r.autoConfirmAt ? (
                      <small className="muted">Waiting for {r.learnerName} to confirm. You are paid automatically on {formatTime(r.autoConfirmAt)}.</small>
                    ) : (
                      <button className="btn btn-small" onClick={() => act(r.id, "taught")}>I taught this lesson</button>
                    )}
                    <button className="btn btn-outline btn-small" onClick={() => act(r.id, "cancel")}>Cancel lesson</button>
                  </>
                )}
                {/* Teacher answers the learner's wish to cancel */}
                {tab === "incoming" && r.status === "accepted" && r.cancelRequested === 1 && (
                  <>
                    <small className="muted">{r.learnerName} asked to cancel this lesson.</small>
                    <button className="btn btn-small" onClick={() => act(r.id, "cancel")}>Approve cancel</button>
                    <button className="btn btn-outline btn-small" onClick={() => act(r.id, "keep")}>Keep lesson</button>
                  </>
                )}

                {/* Learner cancels, asks to cancel, or confirms the lesson */}
                {tab === "outgoing" && r.status === "pending" && (
                  <button className="btn btn-outline btn-small" onClick={() => act(r.id, "cancel")}>Cancel</button>
                )}
                {tab === "outgoing" && r.autoConfirmAt && (
                  <>
                    <small className="muted">{r.teacherName} says this lesson happened. If you do not answer, it is confirmed on {formatTime(r.autoConfirmAt)}.</small>
                    <button className="btn btn-outline btn-small" onClick={() => dispute(r.id)}>It didn't happen</button>
                  </>
                )}
                {tab === "outgoing" && r.status === "accepted" && r.disputed === 1 && (
                  <small className="muted">You said this lesson did not happen. Your credit stays reserved until you confirm or the teacher cancels.</small>
                )}
                {tab === "outgoing" && r.status === "accepted" && r.cancelRequested === 0 && !r.autoConfirmAt && (
                  <button className="btn btn-outline btn-small" onClick={() => act(r.id, "cancel")}>Ask to cancel</button>
                )}
                {tab === "outgoing" && r.status === "accepted" && r.cancelRequested === 1 && (
                  <small className="muted">Waiting for the teacher to answer your cancel request.</small>
                )}
                {tab === "outgoing" && r.status === "accepted" && (
                  <button className="btn btn-small" onClick={() => setCompletingId(completingId === r.id ? null : r.id)}>
                    Lesson done
                  </button>
                )}
              </div>
            </div>

            {completingId === r.id && (
              <form className="form complete-form" onSubmit={(e) => { e.preventDefault(); act(r.id, "complete", { rating: Number(rating), review }); }}>
                <p className="muted">Confirming moves 1 credit from you to {r.teacherName}.</p>
                <label>
                  Rating
                  <select value={rating} onChange={(e) => setRating(e.target.value)}>
                    {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} star{n === 1 ? "" : "s"}</option>)}
                  </select>
                </label>
                <label>
                  Short review (optional)
                  <input value={review} maxLength={500} onChange={(e) => setReview(e.target.value)} />
                </label>
                <button className="btn btn-small">Confirm and pay 1 credit</button>
              </form>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
