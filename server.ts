import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";
import axios from "axios";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Route: Image Fetching (Wikipedia/MediaWiki)
  app.get("/api/images", async (req, res) => {
    try {
      const { query } = req.query;
      if (!query) return res.status(400).json({ error: "Query is required" });

      // Use Wikipedia as a free, high-relevance source for educational images
      const wikiUrl = `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(query as string)}&prop=pageimages&format=json&pithumbsize=800&origin=*`;
      const wikiResponse = await axios.get(wikiUrl, {
        headers: {
          'User-Agent': 'EduLexa/1.0 (https://ais-pre-jivmurcr3fdl3oi2ttohqd-610502040887.asia-east1.run.app; contact: ganesh9.11@gmail.com) Axios/1.x'
        }
      });
      const pages = wikiResponse.data.query.pages;
      const firstPageId = Object.keys(pages)[0];
      const thumbnail = pages[firstPageId]?.thumbnail?.source;

      res.json({ imageUrl: thumbnail || null });
    } catch (error) {
      console.error("Image Fetch Error:", error);
      res.json({ imageUrl: null });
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
    const distPath = path.join(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
