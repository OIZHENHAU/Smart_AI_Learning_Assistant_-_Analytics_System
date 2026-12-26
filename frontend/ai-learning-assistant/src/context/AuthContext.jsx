import React, { createContext, useContext, useState, useEffect, useRef } from "react";
import { getToken, getStoredUser, saveSession, saveUser, clearSession, getStudySessionId, saveStudySessionId } from "../utils/authStorage";
import progressService from "../services/ProgressService";

// createContext() is a React API that creates a "container" for data you want to share 
// across many components without manually passing the props down through every level.
const AuthContext = createContext(); 

export const useAuth = () => {
    //useContext(AuthContext) - it wraps in the custom useAuth() hook.
    /*
    Here, instead of every component calling useContext(AuthContext) directly, 
    that call is placed inside another function — useAuth — and other components call useAuth() 
    instead. That's what "wrapped" means: useAuth is a thin custom hook whose 
    body is just useContext(AuthContext) plus one extra step (the safety check).
    */
    const context = useContext(AuthContext);

    if (!context) {
        throw new Error("useAuth must be used within a AuthProvider.");
    }

    return context;
};

export const AuthProvider = ({children}) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const sessionIdRef = useRef(null); //id of the current study session
    const isStartingRef = useRef(false); //stops StrictMode from creating two rows

    useEffect(() => { checkAuthStatus(); }, []);

    const checkAuthStatus = async () => {
        try {
            const token = getToken();
            const userData = getStoredUser();

            if (token && userData) {
                setUser(userData);
                setIsAuthenticated(true);
            }

        } catch (error) {
            console.error("Authentication checked was failed due to: " + error);
            logout();

        } finally {
            setLoading(false);
        }

    };

    const login = (userData, token) => {
        saveSession(token, userData);

        setUser(userData);
        setIsAuthenticated(true);
    };

    const startStudySession = async () => {
        const savedId = getStudySessionId();
        if (savedId) {
            sessionIdRef.current = savedId; //page was reloaded, continue the same session
            return;
        }

        if (isStartingRef.current) return;
        isStartingRef.current = true;

        try {
            const data = await progressService.getStartSession();
            sessionIdRef.current = data.data.sessionId;
            saveStudySessionId(data.data.sessionId);
        } catch (error) {
            console.error("Fail to start the study session due to: " + error);
        } finally {
            isStartingRef.current = false;
        }
    };

    const endStudySession = async () => {
        const sessionId = sessionIdRef.current;
        if (!sessionId) return;

        //so the same session is not ended twice
        sessionIdRef.current = null;

        try {
            await progressService.getEndSession(sessionId);
        } catch (error) {
            console.error("Fail to end the study session due to: " + error);
        }
    };

    //Save the minutes so far, but keep the session running
    const saveStudyTime = async () => {
        if (!sessionIdRef.current) return;

        try {
            await progressService.getEndSession(sessionIdRef.current);
        } catch (error) {
            console.error("Fail to save the study time due to: " + error);
        }
    };

    const logout = async () => {
        //End the study session first, because the request needs the token.
        await endStudySession();

        clearSession();
        setUser(null);
        setIsAuthenticated(false);
        window.location.href = '/'

    };

    const updateUser = (updatedUserData) => {
        const newUserData = { ...user, ...updatedUserData };
        saveUser(newUserData);
        setUser(newUserData);
    }

    const value = {
        user,
        loading,
        isAuthenticated,
        login,
        logout,
        updateUser,
        checkAuthStatus,
        startStudySession,
        endStudySession,
        saveStudyTime
    };

    //AuthContext.Provider wraps components and supplies the value. Any components inside it can read that value.
    /*
    - AuthProvider holds the actual auth state (user, isAuthenticated, login, logout, etc) 
    and passes it into AuthContext.Provider as a value.
    - Anywhere else in the app, a component can call useAuth() to get user, login(), 
    logout(), etc. directly — no need to pass them down as props through every parent component.
    */
    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>

}