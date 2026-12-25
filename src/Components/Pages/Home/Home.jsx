import { Navigate } from "react-router-dom";
import useAuth from "../../../hooks/useAuth";
import useAdmin from "../../../hooks/useAdmin";

const Home = () => {
    const { user, loading } = useAuth();
    const [isAdmin, isAdminLoading] = useAdmin();

    if (loading || (user && isAdminLoading)) return null;
    if (user && isAdmin) return <Navigate to="/software" replace />;

    return (
        <div>
            <h3>Home1</h3>
        </div>
    );
};

export default Home;