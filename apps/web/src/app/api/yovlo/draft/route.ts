/**
 * The same API as `[...route]`, in a function of its own: vercel.json lets
 * Vercel end this one when the panel goes away, so the AI request stops too.
 * Never for the rest of the API: there a write that has begun must finish.
 */
export { POST, OPTIONS } from "../../[...route]/route";
