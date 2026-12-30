import { createUserWithEmailAndPassword, onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword, signOut } from "firebase/auth";
import { createContext, useEffect, useRef, useState } from "react";
import { auth } from "../Components/Firebase/firebase.config";
import useAxiosPublic from "./useAxiosPublic";
import { disableAdminPush } from "./push";


export const AuthContext = createContext(null);

const AuthProvider = ({ children }) => {
    const axiosPublic = useAxiosPublic();

    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const loginWait = useRef(null); // login এর সময় server token আসা পর্যন্ত অপেক্ষা

    const createUser = (email, password) => {
        setLoading(true);
        return createUserWithEmailAndPassword(auth, email, password)
            .catch((err) => { setLoading(false); throw err; });
    }

    const signIn = (email, password) => {
        setLoading(true);
        return new Promise((resolve, reject) => {
            loginWait.current = { resolve, reject };
            signInWithEmailAndPassword(auth, email, password).catch((err) => {
                loginWait.current = null;
                setLoading(false);
                reject(err);
            });
        });
    }

    const logOut = async () => {
        setLoading(true);
        await disableAdminPush().catch(() => { });
        return signOut(auth);
    }

    const resetPassword = (email) => {
        return sendPasswordResetEmail(auth, email);
    };

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, currentUser => {
            setUser(currentUser);
            if (currentUser) {
                // get token and store client
                currentUser.getIdToken()
                    .then(idToken => axiosPublic.post('/jwt', { idToken }))
                    .then(res => {
                        if (!res.data.token) throw new Error('no token');
                        localStorage.setItem('access-token', res.data.token);
                        loginWait.current?.resolve();
                        loginWait.current = null;
                        setLoading(false);
                    })
                    .catch((err) => {
                        console.error('JWT fetch failed:', err?.response?.status, err?.response?.data || err.message);
                        localStorage.removeItem('access-token');
                        const wait = loginWait.current;
                        loginWait.current = null;
                        if (!wait) return setLoading(false);
                        // login এর সময় ব্যর্থ হলে Firebase থেকেও logout
                        signOut(auth).finally(() => wait.reject(err));
                    });
            }
            else {
                // TODO: remove token (if token stored in the client side: Local storage, caching, in memory)
                localStorage.removeItem('access-token');
                setLoading(false);
            }

        });
        return () => {
            return unsubscribe();
        }
    }, [axiosPublic])

    const authInfo = {
        user,
        loading,
        createUser,
        signIn,
        logOut,
        resetPassword
    }

    return (
        <AuthContext.Provider value={authInfo}>
            {children}
        </AuthContext.Provider>
    );
};

export default AuthProvider;