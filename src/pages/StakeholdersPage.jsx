import { useParams } from "react-router-dom";
import RegisterPage from "../components/registers/RegisterPage.jsx";

export default function StakeholdersPage() {
  return <RegisterPage pid={Number(useParams().pid)} configKey="stakeholders" />;
}
