// Small components for the three states of any page that loads data: loading, error, empty.
export function ErrorMessage({ message }: { message: string }) {
  return (
    <p className="alert alert-error" role="alert">
      {message}
    </p>
  );
}

export function Loading() {
  return <p className="muted">Loading...</p>;
}
