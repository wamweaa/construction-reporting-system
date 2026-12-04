import { useParams } from "react-router-dom";
import RegisterPage from "../components/registers/RegisterPage.jsx";

export default function SafetyPage() {
  return <RegisterPage pid={Number(useParams().pid)} configKey="safety-incidents" />;
}
