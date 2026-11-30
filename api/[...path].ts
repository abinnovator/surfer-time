import type { Request, Response } from "express"
import { app, initializeServer } from "../server/index.js"

export const config = {
  api: {
    bodyParser: false,
  },
}

export default async function handler(request: Request, response: Response): Promise<void> {
  try {
    await initializeServer()
    app(request, response)
  } catch (error) {
    console.error("Surfer Time API initialization failed:", error)
    if (!response.headersSent) {
      response.status(500).json({ error: "The API could not be initialized." })
    }
  }
}
