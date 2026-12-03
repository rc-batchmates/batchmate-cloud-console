/**
 * The splash screen lives in `app.html`, because with SSR off no Svelte
 * component renders until the first page's `load` functions finish. Once the
 * app mounts it is removed, and these functions do nothing.
 */
const DEFAULT_MESSAGE = "Loading…";

function setMessage(message: string) {
  const element = document.getElementById("splash-message");
  if (element) {
    element.textContent = message;
  }
}

/** Shows `message` on the splash screen until `promise` settles. */
export function withSplashMessage<T>(message: string, promise: Promise<T>): Promise<T> {
  setMessage(message);
  return promise.finally(() => setMessage(DEFAULT_MESSAGE));
}

export function removeSplash() {
  document.getElementById("splash")?.remove();
}
