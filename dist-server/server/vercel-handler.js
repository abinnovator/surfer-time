import { app, initializeServer } from "./index.js";
export function routeParam(request, name) {
    const value = request.query[name];
    if (typeof value !== "string") {
        throw new Error(`Missing Vercel route parameter: ${name}`);
    }
    return value;
}
export function createVercelHandler(getPath) {
    return async (request, response) => {
        try {
            await initializeServer();
            const requestUrl = request.url ?? "/";
            const routePath = getPath(request);
            const queryIndex = requestUrl.indexOf("?");
            const search = queryIndex >= 0 ? requestUrl.slice(queryIndex) : "";
            if (routePath) {
                request.url = `${routePath}${search}`;
            }
            else if (requestUrl !== "/api" && !requestUrl.startsWith("/api/")) {
                request.url = `/api${requestUrl.startsWith("/") ? "" : "/"}${requestUrl}`;
            }
        }
        catch (error) {
            console.error("Surfer Time API initialization failed:", error);
            if (!response.headersSent) {
                response.status(500).json({ error: "The API could not be initialized." });
            }
            return;
        }
        app(request, response);
    };
}
