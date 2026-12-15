import { NOT_ADMIN_ERR_MSG, UNAUTHED_ERR_MSG } from '@shared/const';
import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import type { TrpcContext } from "./context";
import {requireStaffAction, requireRecentStaffAuth, auditStaffAccess} from '../staffPolicy';

const t = initTRPC.context<TrpcContext>().meta<{staffOnly?:boolean}>().create({
  transformer: superjson,
});

export const router = t.router;
export const publicProcedure = t.procedure;

const requireUser = t.middleware(async opts => {
  const { ctx, next } = opts;

  if (!ctx.user) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
  }

  return next({
    ctx: {
      ...ctx,
      user: ctx.user,
    },
  });
});

export const protectedProcedure = t.procedure.use(requireUser);

export const adminProcedure = t.procedure.meta({staffOnly:true}).use(
  t.middleware(async opts => {
    const { ctx, next } = opts;

    if (!ctx.user || ctx.user.role !== 'admin') {
      throw new TRPCError({ code: "FORBIDDEN", message: NOT_ADMIN_ERR_MSG });
    }
    requireStaffAction(ctx.user, opts.path);
    if(process.env.REQUIRE_STAFF_MFA === "true" && !ctx.user.mfaEnabled && !opts.path.startsWith("adminAuth.mfa"))throw new TRPCError({code:"FORBIDDEN",message:"Enrol two-factor authentication in Admin Security before using the workspace."});
    requireRecentStaffAuth(opts.path, ctx.adminAuthenticatedAt);
    if ((opts.type === "mutation" && !opts.path.startsWith("adminAuth.")) || /^(customers|orders)\.(exportCsv|byId|list)$/.test(opts.path)) await auditStaffAccess(ctx.user, opts.path);

    return next({
      ctx: {
        ...ctx,
        user: ctx.user,
      },
    });
  }),
);

// Storefront customer auth - entirely separate from the admin (`user`) session.
export const customerProcedure = t.procedure.use(
  t.middleware(async opts => {
    const { ctx, next } = opts;

    if (!ctx.customer || !ctx.customer.emailVerified) {
      throw new TRPCError({ code: "UNAUTHORIZED", message: "Please sign in to your account." });
    }

    return next({
      ctx: {
        ...ctx,
        customer: ctx.customer,
      },
    });
  }),
);
