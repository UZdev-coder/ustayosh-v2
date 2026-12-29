import { router } from "./trpc";
import { adminRouter } from "./routers/admin";
import { applicationRouter } from "./routers/application";
import { authRouter } from "./routers/auth";
import { listingRouter } from "./routers/listing";
import { orderRouter } from "./routers/order";
import { reviewRouter } from "./routers/review";

export const appRouter = router({
  admin: adminRouter,
  auth: authRouter,
  listing: listingRouter,
  application: applicationRouter,
  order: orderRouter,
  review: reviewRouter,
});

export type AppRouter = typeof appRouter;
