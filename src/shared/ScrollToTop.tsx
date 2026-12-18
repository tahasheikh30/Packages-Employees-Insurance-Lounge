import { useEffect } from "react";
import { useLocation } from "react-router-dom";

/** Every page opens at its top; a link to another page must not keep the scroll position of the last one. */
export function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}
