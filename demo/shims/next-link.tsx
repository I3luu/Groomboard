import type { AnchorHTMLAttributes } from "react";
import { navigate } from "./router-store";

export default function Link({ href, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  return (
    <a
      {...rest}
      href={"#" + href.replace(/^\//, "").replace(/\//g, "-")}
      onClick={(e) => {
        onClick?.(e);
        e.preventDefault();
        navigate(href);
      }}
    />
  );
}
