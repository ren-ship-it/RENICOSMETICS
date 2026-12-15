import type { Express, Request, Response, NextFunction } from "express";
import { getDb, getPublicProducts } from "../db";
import { productRouteHtml, resolveProductRoute, type PublicProductRow } from "./routeMeta";

/** Reads the public catalogue; null means the catalogue could not be read (never "missing"). */
async function loadCatalogue(): Promise<PublicProductRow[] | null> {
  try {
    if (!(await getDb())) return null;
    return (await getPublicProducts()) as PublicProductRow[];
  } catch {
    return null;
  }
}

/**
 * GET /products/:slug — answers with the correct HTTP status and route metadata.
 * `renderShell` returns the HTML shell (dev: transformed by Vite; prod: dist/index.html).
 */
export function registerProductRoute(app: Express, renderShell: (req: Request) => Promise<string>) {
  app.get("/products/:slug", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const slug = String(req.params.slug ?? "");
      const outcome = resolveProductRoute(slug, await loadCatalogue());
      const shell = await renderShell(req);
      const { status, html, headers } = productRouteHtml(shell, slug, outcome);
      res.status(status).set({ "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache", ...headers }).end(html);
    } catch (error) {
      next(error);
    }
  });
}
