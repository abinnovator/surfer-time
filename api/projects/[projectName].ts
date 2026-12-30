import { createVercelHandler, routeParam } from "../../server/vercel-handler.js"

export default createVercelHandler((request) =>
  `/api/projects/${encodeURIComponent(routeParam(request, "projectName"))}`,
)
