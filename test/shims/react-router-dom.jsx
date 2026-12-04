// Test-only stand-in: just enough router to server-render pages.
import { createElement } from "react";
const G = globalThis;
export const Link = ({ to, children, ...r }) => createElement("a", { href: to, ...r }, children);
export const NavLink = ({ to, children, className, end, ...r }) => createElement("a", { href: to, className: typeof className === "function" ? className({ isActive: false }) : className, ...r }, children);
export const Navigate = ({ to }) => createElement("span", { "data-navigate": to });
export const Outlet = () => null;
export const Route = () => null;
export const Routes = ({ children }) => children;
export const BrowserRouter = ({ children }) => children;
export const useNavigate = () => () => {};
export const useParams = () => G.__params || {};
export const useLocation = () => ({ pathname: "/", state: null });
export const useMatch = (pattern) => {
  const p = typeof pattern === "string" ? pattern : pattern.path;
  return (G.__matches || {})[p] || null;
};
