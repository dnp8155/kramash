import { useLocation, useNavigate } from "react-router-dom";

// "Back" on the public pages: goes to the previous page, or to the home page when this page was opened
// directly (from Google, a shared link or a new tab), where there's nothing to go back to.
export default function useBackOrHome() {
  const navigate = useNavigate();
  const location = useLocation();
  return () => (location.key && location.key !== "default" ? navigate(-1) : navigate("/"));
}
