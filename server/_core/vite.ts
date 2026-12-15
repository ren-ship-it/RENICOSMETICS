import express, { type Express } from "express";
import fs from "fs";
import { type Server } from "http";
import { nanoid } from "nanoid";
import path from "path";
import { createServer as createViteServer } from "vite";
import viteConfig from "../../vite.config";
import { registerProductRoute } from "../seo/productRoute";

export async function setupVite(app: Express, server: Server) {
  const serverOptions = {
    middlewareMode: true,
    hmr: { server },
    allowedHosts: true as const,
  };

  const vite = await createViteServer({
    ...viteConfig,
    configFile: false,
    server: serverOptions,
    appType: "custom",
  });

  app.use(vite.middlewares);
  // A missing compiled asset must not be treated as an application route. This
  // keeps failed lazy imports explicit in development just as serveStatic does
  // in production, instead of returning the HTML shell with a 200 response.
  app.use("/assets", (req, res, next) => {
    if (path.extname(req.path)) {
      res.status(404).type("text/plain").send("Asset unavailable. Reload the page.");
      return;
    }
    next();
  });
  registerProductRoute(app, async req => {
    const clientTemplate = path.resolve(import.meta.dirname, "../..", "client", "index.html");
    let template = await fs.promises.readFile(clientTemplate, "utf-8");
    template = template.replace(`src="/src/main.tsx"`, `src="/src/main.tsx?v=${nanoid()}"`);
    return vite.transformIndexHtml(req.originalUrl, template);
  });
  app.use("*", async (req, res, next) => {
    const url = req.originalUrl;

    try {
      const clientTemplate = path.resolve(
        import.meta.dirname,
        "../..",
        "client",
        "index.html"
      );

      // always reload the index.html file from disk incase it changes
      let template = await fs.promises.readFile(clientTemplate, "utf-8");
      template = template.replace(
        `src="/src/main.tsx"`,
        `src="/src/main.tsx?v=${nanoid()}"`
      );
      const page = await vite.transformIndexHtml(url, template);
      res.status(200).set({ "Content-Type": "text/html" }).end(page);
    } catch (e) {
      vite.ssrFixStacktrace(e as Error);
      next(e);
    }
  });
}

export function serveStatic(app: Express) {
  // Prefer the project build path so source-based production launches (for
  // example, hosts that auto-detect `server/index.ts`) and bundled launches
  // serve the identical `dist/public` storefront. The module-relative path is
  // retained only as a fallback for the bundled runtime layout.
  const projectDistPath = path.resolve(process.cwd(), "dist", "public");
  const bundledDistPath = path.resolve(import.meta.dirname, "public");
  const distPath = fs.existsSync(projectDistPath) ? projectDistPath : bundledDistPath;
  if (!fs.existsSync(distPath)) {
    console.error(
      `Could not find the build directory: ${distPath}, make sure to build the client first`
    );
  }

  app.use("/assets", express.static(path.join(distPath,"assets"),{immutable:true,maxAge:"1y"}));
  app.use("/assets", (_req,res)=>res.status(404).type("text/plain").send("Asset unavailable. Reload the page."));
  app.use(express.static(distPath,{setHeaders:(res,file)=>{if((file.endsWith(".html")||file.endsWith("release.json"))&&!res.hasHeader("Cache-Control"))res.setHeader("Cache-Control","no-cache");}}));

  registerProductRoute(app, async () => fs.promises.readFile(path.resolve(distPath, "index.html"), "utf-8"));

  // fall through to index.html if the file doesn't exist
  app.use("*", (_req, res) => {
    if (!res.hasHeader("Cache-Control")) res.setHeader("Cache-Control","no-cache");
    res.sendFile(path.resolve(distPath, "index.html"));
  });
}
