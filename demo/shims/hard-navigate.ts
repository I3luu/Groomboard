import { navigate } from "./router-store";
export function hardNavigate(path: string) {
  navigate(path);
}
