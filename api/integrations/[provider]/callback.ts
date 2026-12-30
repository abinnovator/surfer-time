import { createVercelHandler, routeParam } from "../../../server/vercel-handler.js"

export default createVercelHandler((request) =>
  `/api/integrations/${encodeURIComponent(routeParam(request, "provider"))}/callback`,
)
