import { z } from "zod";
import { userRoleSchema } from "@/lib/types";
import { adminProcedure, router } from "../trpc";
import {
  adminRefundOrder,
  adminReleaseOrder,
  adminSetListingHidden,
  adminSetUserPro,
  adminSetUserRole,
  getAdminOverview,
} from "../services/admin";

export const adminRouter = router({
  overview: adminProcedure.query(({ ctx }) => getAdminOverview(ctx.user.id)),

  setUserRole: adminProcedure
    .input(z.object({ userId: z.string().min(1), role: userRoleSchema }))
    .mutation(({ ctx, input }) => adminSetUserRole(ctx.user.id, input)),

  setUserPro: adminProcedure
    .input(z.object({ userId: z.string().min(1), active: z.boolean() }))
    .mutation(({ ctx, input }) => adminSetUserPro(ctx.user.id, input)),

  setListingHidden: adminProcedure
    .input(z.object({ listingId: z.string().min(1), hidden: z.boolean() }))
    .mutation(({ ctx, input }) => adminSetListingHidden(ctx.user.id, input)),

  releaseOrder: adminProcedure
    .input(z.object({ orderId: z.string().min(1), idempotencyKey: z.string().min(8).max(120) }))
    .mutation(({ ctx, input }) => adminReleaseOrder(ctx.user.id, input)),

  refundOrder: adminProcedure
    .input(z.object({ orderId: z.string().min(1), idempotencyKey: z.string().min(8).max(120) }))
    .mutation(({ ctx, input }) => adminRefundOrder(ctx.user.id, input)),
});
