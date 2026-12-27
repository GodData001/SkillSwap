import type { RequestStatus } from "../types";

// A coloured label for a request status (colours live in styles.css).
export default function StatusBadge({ status }: { status: RequestStatus }) {
  return <span className={`badge badge-${status}`}>{status}</span>;
}
