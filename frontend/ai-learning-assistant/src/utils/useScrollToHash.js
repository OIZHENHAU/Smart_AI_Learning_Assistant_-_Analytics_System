import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

//Scrolls to the element named in the URL's #hash once the page's data is on screen.
export const useScrollToHash = (ready) => {
    const { hash } = useLocation();

    useEffect(() => {
        if (!ready || !hash) return;
        document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, [ready, hash]);
};
