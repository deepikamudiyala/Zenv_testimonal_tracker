import type { AuthEnv } from "@repo/auth/server";
import type { ZohoDC } from "@repo/zoho";

export interface Bindings extends AuthEnv {
  ZOHO_CLIENT_ID?: string;
  ZOHO_CLIENT_SECRET?: string;
  ZOHO_REFRESH_TOKEN?: string;
  ZOHO_DC?: ZohoDC;
}
