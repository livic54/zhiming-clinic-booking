import * as cookie from "cookie";
import { Session } from "../../contracts/constants";
import { Errors } from "../../contracts/errors";
import { verifySessionToken } from "./session";
import { findUserByUnionId } from "../queries/users";

// 自部署版本：只保留会话 Cookie 认证。
// 原 Kimi OAuth 通道（authorization code / JWKS / 用户资料接口）依赖平台设施，
// 离开平台即失效，已移除；职员统一走账号密码登录（auth.staffLogin）。

export async function authenticateRequest(headers: Headers) {
  const cookies = cookie.parse(headers.get("cookie") || "");
  const token = cookies[Session.cookieName];
  if (!token) {
    console.warn("[auth] No session cookie found in request.");
    throw Errors.forbidden("Invalid authentication token.");
  }
  const claim = await verifySessionToken(token);
  if (!claim) {
    throw Errors.forbidden("Invalid authentication token.");
  }
  const user = await findUserByUnionId(claim.unionId);
  if (!user) {
    throw Errors.forbidden("User not found. Please re-login.");
  }
  return user;
}
