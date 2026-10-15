import React, { useState, useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Sidebar from './Sidebar';
import Header from './Header';
import progressService from "../../services/ProgressService";
import achievementService from "../../services/AchievementService";
import BadgeUnlockedModal from "../achievements/BadgeUnlockedModal";

const AppLayout = ({children}) => {
    const [isSideBarOpen, setIsSideBarOpen] = useState(false);
    const [newBadges, setNewBadges] = useState([]);
    const sessionIdRef = useRef(null);
    const location = useLocation();
    const navigate = useNavigate();

    useEffect(() => {
        const startSession = async () => {
            try {
                const data = await progressService.getStartSession();
                sessionIdRef.current = data?.data?.sessionId || null;

            } catch (error) {
                console.error("Fail to catch the start session at the layout due to: " + error);
            }
        };

        const endSession = () => {
            if (sessionIdRef.current) {
                progressService.getEndSession(sessionIdRef.current).catch(() => {});
                sessionIdRef.current = null;
            }
        };

        startSession();

        window.addEventListener("beforeunload", endSession);
        return () => {
            endSession();
            window.removeEventListener("beforeunload", endSession);
        };
    }, []);

    
    useEffect(() => {
        let cancelled = false;

        const checkNewBadges = async () => {
            try {
                const response = await achievementService.getNewUnlockedBadges();
                const badges = Array.isArray(response?.data) ? response.data : [];

                if (!cancelled && badges.length > 0) {
                    setNewBadges(badges);
                }

            } catch (error) {
                console.error("Fail to display the new unlocked badges at the pop up due to: " + error);
            }
        };

        checkNewBadges();

        return () => {
            cancelled = true;
        };

    }, [location.pathname]);

    const closeBadgeModal = async (goToAchievements = false) => {
        const allBadges = newBadges.map((badge) => badge.id);
        setNewBadges([]);

        try {
            await achievementService.markBadgesAsNotified(allBadges);

        } catch (error) {
            console.error("Fail to close the badge modal at the layout due to: " + error);
        }

        if (goToAchievements) {
            navigate('/achievements');
        }
    }

    const toggleSidebar = () => {
        setIsSideBarOpen(!isSideBarOpen);
    };

    return (
            <div className="flex h-screen bg-neutral-50 text-neutral-900">
                <Sidebar isSideBarOpen={isSideBarOpen} toggleSidebar={toggleSidebar}/>
                <div className="flex-1 flex flex-col overflow-hidden">
                    <Header toggleSidebar={toggleSidebar}/>
                    <main className="flex-1 overflow-x-hidden overflow-y-auto p-6">
                        {children}
                    </main>
                </div>

                {/* Badges Pop-Up Modal */}
                <BadgeUnlockedModal badges={newBadges} close={() => closeBadgeModal(false)} viewAchievements={() => closeBadgeModal(true)}/>
            </div>
    );
}

export default AppLayout