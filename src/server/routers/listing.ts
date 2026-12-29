import { z } from "zod";
import { createListingInputSchema, feedFilterSchema } from "@/lib/types";
import { router, publicProcedure, protectedProcedure } from "../trpc";
import {
  closeListing,
  createListing,
  getListingDetail,
  getTrustStats,
  listFeed,
  listMyListings,
  trackListingView,
} from "../services/listings";

export const listingRouter = router({
  list: publicProcedure
    .input(feedFilterSchema.partial().optional())
    .query(({ ctx, input }) => listFeed(input ?? {}, ctx.user?.id)),

  byId: publicProcedure
    .input(z.object({ id: z.string().min(1) }))
    .query(({ ctx, input }) => getListingDetail(input.id, ctx.user?.id)),

  create: protectedProcedure
    .input(createListingInputSchema)
    .mutation(({ ctx, input }) => createListing(ctx.user.id, input)),

  my: protectedProcedure.query(({ ctx }) => listMyListings(ctx.user.id)),

  close: protectedProcedure
    .input(z.object({ listingId: z.string().min(1) }))
    .mutation(({ ctx, input }) => closeListing(ctx.user.id, input.listingId)),

  trackView: publicProcedure
    .input(z.object({ id: z.string().min(1) }))
    .mutation(({ input }) => trackListingView(input.id)),

  stats: publicProcedure.query(() => getTrustStats()),
});
