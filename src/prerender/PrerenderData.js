import { createContext, useContext } from "react";

// Data fetched once at build time for the pre-rendered public pages (e.g. the plans and prices), so the HTML that
// search engines and AI assistants read has the real prices. Empty in the browser: there the page loads it itself.
export const PrerenderData = createContext(null);
export const usePrerenderData = () => useContext(PrerenderData);
