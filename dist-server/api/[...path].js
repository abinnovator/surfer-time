import { createVercelHandler } from "../server/vercel-handler.js";
export const config = { api: { bodyParser: false } };
export default createVercelHandler(() => null);
