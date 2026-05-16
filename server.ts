import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Proxy API for Zendesk
  app.get("/api/zendesk/ticket/:id", async (req, res) => {
    const { id } = req.params;
    const subdomain = process.env.ZENDESK_SUBDOMAIN;
    const email = process.env.ZENDESK_EMAIL;
    const token = process.env.ZENDESK_API_TOKEN;

    if (!subdomain || !email || !token) {
      return res.status(500).json({ error: "Zendesk credentials are not configured in environment variables." });
    }

    try {
      // Basic Auth: email/token:your_token
      const auth = Buffer.from(`${email}/token:${token}`).toString("base64");
      
      const [ticketRes, commentsRes] = await Promise.all([
        fetch(`https://${subdomain}.zendesk.com/api/v2/tickets/${id}.json`, {
          headers: { "Authorization": `Basic ${auth}` }
        }),
        fetch(`https://${subdomain}.zendesk.com/api/v2/tickets/${id}/comments.json?sort_order=desc`, {
          headers: { "Authorization": `Basic ${auth}` }
        })
      ]);

      if (!ticketRes.ok || !commentsRes.ok) {
        return res.status(404).json({ error: "Failed to fetch ticket or comments from Zendesk" });
      }

      const ticketData = await ticketRes.json();
      const commentsData = await commentsRes.json();
      
      res.json({
        ticket: ticketData.ticket,
        comments: commentsData.comments
      });
    } catch (error: any) {
      console.error("Zendesk API Error:", error);
      res.status(500).json({ error: "Internal Server Error" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
