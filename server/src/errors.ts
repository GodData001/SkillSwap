// An error that carries an HTTP status code, so route code can simply `throw` it.
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
  }
}
