import { z } from "zod";
import { reviewInputSchema } from "@/lib/types";
import { router, publicProcedure, protectedProcedure } from "../trpc";
import { createReview, listReviewsForUser } from "../services/reviews";

export const reviewRouter = router({
  create: protectedProcedure
    .input(reviewInputSchema)
    .mutation(({ ctx, input }) => createReview(ctx.user.id, input)),

  forUser: publicProcedure
    .input(z.object({ userId: z.string().min(1) }))
    .query(({ input }) => listReviewsForUser(input.userId)),
});
