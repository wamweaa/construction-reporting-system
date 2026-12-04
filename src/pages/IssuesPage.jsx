import { useParams } from "react-router-dom";
import RegisterPage from "../components/registers/RegisterPage.jsx";

export default function IssuesPage() {
  return <RegisterPage pid={Number(useParams().pid)} configKey="issues" />;
}
