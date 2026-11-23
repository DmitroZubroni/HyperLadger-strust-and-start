import { createBrowserRouter } from "react-router-dom";
import Dashboard from "../ui/pages/Dashboard.jsx";

const routes = [
    { path: "/", element: <Dashboard /> },
];
const routing = createBrowserRouter(routes);
export { routing };
