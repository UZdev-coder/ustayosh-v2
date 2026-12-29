import { z } from "zod";
import { escrowActionInputSchema } from "@/lib/types";
import { router, protectedProcedure } from "../trpc";
import {
  confirmRelease,
  getOrderForViewer,
  listMyOrders,
  openDispute,
  refundOrder,
  submitWork,
} from "../services/escrow";

export const orderRouter = router({
  mine: protectedProcedure.query(({ ctx }) => listMyOrders(ctx.user.id)),

  byId: protectedProcedure
    .input(z.object({ orderId: z.string().min(1) }))
    .query(({ ctx, input }) => getOrderForViewer(ctx.user.id, input.orderId)),

  submit: protectedProcedure
    .input(escrowActionInputSchema)
    .mutation(({ ctx, input }) => submitWork(ctx.user.id, input)),

  confirm: protectedProcedure
    .input(escrowActionInputSchema)
    .mutation(({ ctx, input }) => confirmRelease(ctx.user.id, input)),

  dispute: protectedProcedure
    .input(escrowActionInputSchema)
    .mutation(({ ctx, input }) => openDispute(ctx.user.id, input)),

  refund: protectedProcedure
    .input(escrowActionInputSchema)
    .mutation(({ ctx, input }) => refundOrder(ctx.user.id, input)),
});
