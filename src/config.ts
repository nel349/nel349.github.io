// Where the live answers come from. The Worker URL is set at build time from
// VITE_API_BASE; when it is empty, `ask` answers from the passages in the
// browser instead of calling a model.

export const API_BASE: string = (import.meta.env.VITE_API_BASE ?? "").replace(/\/+$/, "");

export { API_ROUTES } from "./protocol";
