import { useRef } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import useAuth from "../../../hooks/useAuth";
import useAdmin from "../../../hooks/useAdmin";

const isApp = () =>
    window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;

const Home = () => {
    const navigate = useNavigate();
    const { user, loading } = useAuth();
    const [isAdmin, isAdminLoading] = useAdmin();
    const taps = useRef([]);

    const secretTap = () => {
        const now = Date.now();
        taps.current = [...taps.current.filter((t) => now - t < 10000), now];
        if (taps.current.length >= 3) {
            taps.current = [];
            navigate("/burger");
        }
    };

    if (loading || (user && isAdminLoading)) return null;
    if (user && isAdmin) return <Navigate to="/software" replace />;

    return (
        <div>
            <h3>Home1</h3>

            {isApp() && (
                <button
                    type="button"
                    onClick={secretTap}
                    aria-label="hidden"
                    className="fixed left-0 bottom-0 z-40 w-11 h-11 p-0 border-0 bg-transparent outline-none cursor-default touch-manipulation"
                />
            )}
        </div>
    );
};

export default Home;