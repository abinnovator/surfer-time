import { createVercelHandler, routeParam } from "../../../server/vercel-handler.js"

export default createVercelHandler((request) =>
  `/api/users/${encodeURIComponent(routeParam(request, "id"))}/badge.svg`,
)
