import type { AnyTRPCRouter } from "@trpc/server";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import type { RequestHandler } from "express";

export function createAppTrpcMiddleware<TRouter extends AnyTRPCRouter>(
  options: Parameters<typeof createExpressMiddleware<TRouter>>[0],
): RequestHandler {
  const normal = createExpressMiddleware<TRouter>(options);
  const ownerRead = createExpressMiddleware<TRouter>(Object.assign({}, options, { allowMethodOverride: true }));
  return (req, res, next) => {
    const handler = req.method === "POST" && req.path === "/teamFlex.checkoutOrganizations" ? ownerRead : normal;
    return handler(req, res, next);
  };
}
