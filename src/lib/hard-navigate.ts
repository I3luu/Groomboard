/** Full page load, used after sign-in/out so the session cookie is re-read everywhere. */
export function hardNavigate(path: string) {
  window.location.href = path;
}
