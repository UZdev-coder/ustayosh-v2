import { z } from "zod";
import { loginInputSchema, registerInputSchema, updateProfileInputSchema } from "@/lib/types";
import { router, publicProcedure, protectedProcedure } from "../trpc";
import { loginUser, registerUser, revokeSessions } from "../services/auth";
import { toMeDTO } from "../services/serialize";
import { updateProfile, upgradeToPro } from "../services/profile";

export const authRouter = router({
  register: publicProcedure
    .input(registerInputSchema)
    .mutation(({ ctx, input }) => {
      const user = registerUser(input);
      ctx.setSession(user.id, user.sessionVersion);
      return toMeDTO(user);
    }),

  login: publicProcedure.input(loginInputSchema).mutation(({ ctx, input }) => {
    const user = loginUser(input);
    ctx.setSession(user.id, user.sessionVersion);
    return toMeDTO(user);
  }),

  logout: protectedProcedure.mutation(({ ctx }) => {
    revokeSessions(ctx.user.id);
    ctx.clearSession();
    return { ok: true } as const;
  }),

  me: publicProcedure.query(({ ctx }) => {
    return ctx.user ? toMeDTO(ctx.user) : null;
  }),

  updateProfile: protectedProcedure
    .input(updateProfileInputSchema)
    .mutation(({ ctx, input }) => updateProfile(ctx.user.id, input)),

  upgradePro: protectedProcedure
    .input(z.object({ idempotencyKey: z.string().min(8).max(120) }))
    .mutation(({ ctx, input }) => upgradeToPro(ctx.user.id, input.idempotencyKey)),
});
