import { z } from "zod";
import type { MyApplicationDTO } from "@/lib/dto";
import { applyInputSchema } from "@/lib/types";
import { router, protectedProcedure } from "../trpc";
import { getStore } from "../store";
import {
  acceptApplication,
  applyToListing,
  rejectApplication,
  withdrawApplication,
} from "../services/applications";
import { toMyApplicationDTO } from "../services/serialize";

export const applicationRouter = router({
  create: protectedProcedure
    .input(applyInputSchema.extend({ listingId: z.string().min(1) }))
    .mutation(({ ctx, input }) =>
      applyToListing(ctx.user.id, input.listingId, {
        message: input.message,
        proposedPriceTiyin: input.proposedPriceTiyin,
      }),
    ),

  mine: protectedProcedure.query(({ ctx }): MyApplicationDTO[] => {
    const store = getStore();
    return store
      .listApplicationsByApplicant(ctx.user.id)
      .map((application) => toMyApplicationDTO(store, application))
      .filter((dto): dto is MyApplicationDTO => dto !== null);
  }),

  withdraw: protectedProcedure
    .input(z.object({ applicationId: z.string().min(1) }))
    .mutation(({ ctx, input }) => withdrawApplication(ctx.user.id, input.applicationId)),

  reject: protectedProcedure
    .input(z.object({ applicationId: z.string().min(1) }))
    .mutation(({ ctx, input }) => rejectApplication(ctx.user.id, input.applicationId)),

  accept: protectedProcedure
    .input(z.object({ applicationId: z.string().min(1) }))
    .mutation(({ ctx, input }) => acceptApplication(ctx.user.id, input.applicationId)),
});
