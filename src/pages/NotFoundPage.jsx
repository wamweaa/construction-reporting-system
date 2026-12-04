import { ButtonLink } from "../components/ui/Button.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";

export default function NotFoundPage() {
  return <EmptyState title="Page not found" body="The page you are looking for does not exist or has moved." action={<ButtonLink to="/">Go to the dashboard</ButtonLink>} />;
}
