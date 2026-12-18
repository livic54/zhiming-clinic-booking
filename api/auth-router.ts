import * as cookie from "cookie";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { Session } from "../contracts/constants";
import { getSessionCookieOptions } from "./lib/cookies";
import { createRouter, authedQuery, publicQuery } from "./middleware";
import { getDb } from "./queries/connection";
import { staffAccounts } from "../db/schema";
import { signSessionToken } from "./kimi/session";
import { env } from "./lib/env";
import { verifyPassword, hashPassword } from "./lib/staff-password";
import { TRPCError } from "@trpc/server";

export const authRouter = createRouter({
  staffLogin: publicQuery
    .input(z.object({ username: z.string().min(1).max(64), password: z.string().min(1).max(128) }))
    .mutation(async ({ input, ctx }) => {
      const db = getDb();
      const account = (
        await db.select().from(staffAccounts).where(eq(staffAccounts.username, input.username))
      )[0];
      if (!account || !(await verifyPassword(input.password, account.passwordHash))) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "用户名或密码错误" });
      }
      const token = await signSessionToken({
        unionId: `staff:${account.id}`,
        clientId: env.appId,
      });
      const opts = getSessionCookieOptions(ctx.req.headers);
      ctx.resHeaders.append(
        "set-cookie",
        cookie.serialize(Session.cookieName, token, {
          ...opts,
          priority: opts.priority?.toLowerCase() as "low" | "medium" | "high" | undefined,
          sameSite: opts.sameSite?.toLowerCase() as "lax" | "strict" | "none" | undefined,
          maxAge: Session.maxAgeMs / 1000,
        }),
      );
      return { success: true };
    }),

  staffChangePassword: authedQuery
    .input(z.object({ current: z.string().min(1), next: z.string().min(8).max(128) }))
    .mutation(async ({ input, ctx }) => {
      const db = getDb();
      if (!ctx.user?.unionId.startsWith("staff:")) {
        throw new TRPCError({ code: "FORBIDDEN", message: "仅职员账号可修改密码" });
      }
      const accountId = Number(ctx.user.unionId.slice(6));
      const account = (
        await db.select().from(staffAccounts).where(eq(staffAccounts.id, accountId))
      )[0];
      if (!account || !(await verifyPassword(input.current, account.passwordHash))) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "当前密码错误" });
      }
      await db
        .update(staffAccounts)
        .set({ passwordHash: await hashPassword(input.next) })
        .where(eq(staffAccounts.id, accountId));
      return { success: true };
    }),
  me: authedQuery.query((opts) => opts.ctx.user),
  logout: authedQuery.mutation(async ({ ctx }) => {
    const opts = getSessionCookieOptions(ctx.req.headers);
    ctx.resHeaders.append(
      "set-cookie",
      cookie.serialize(Session.cookieName, "", {
        httpOnly: opts.httpOnly,
        path: opts.path,
        sameSite: opts.sameSite?.toLowerCase() as "lax" | "none",
        secure: opts.secure,
        maxAge: 0,
      }),
    );
    return { success: true };
  }),
});
