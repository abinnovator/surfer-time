import { createVercelHandler, routeParam } from "../../server/vercel-handler.js"

export default createVercelHandler((request) =>
  `/api/work-tokens/${encodeURIComponent(routeParam(request, "id"))}`,
)
