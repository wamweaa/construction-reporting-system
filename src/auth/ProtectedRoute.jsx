import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "./AuthContext.jsx";
import { can } from "../lib/permissions.js";
import { PageSkeleton } from "../components/ui/Skeleton.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";

export default function ProtectedRoute({ permission }) {
  const { user, status } = useAuth();
  const location = useLocation();
  if (status === "loading") return <PageSkeleton />;
  if (status === "anon") return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (permission && !can(user, permission)) {
    return <EmptyState title="You do not have access to this page" body="Ask an administrator if you think you should." />;
  }
  return <Outlet />;
}
