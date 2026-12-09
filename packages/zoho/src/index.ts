/**
 * Minimal, fetch-only Zoho CRM client (works on Cloudflare Workers, Bun and Node).
 * Uses the OAuth "self client" refresh-token flow:
 *   https://www.zoho.com/crm/developer/docs/api/v8/oauth-overview.html
 */

/** Zoho data centre. India accounts use "in", global uses "com". */
export type ZohoDC = "com" | "in" | "eu" | "com.au" | "jp" | "ca" | "sa" | "com.cn";

export interface ZohoConfig {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
  dc?: ZohoDC;
  apiVersion?: string;
}

export interface ZohoLead {
  First_Name?: string;
  Last_Name: string;
  Email: string;
  Company?: string;
  Lead_Source?: string;
  [field: string]: unknown;
}

interface ZohoRecordResult {
  code: string;
  status: "success" | "error";
  message: string;
  details: { id?: string } & Record<string, unknown>;
}

export class ZohoError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly body?: unknown,
  ) {
    super(message);
    this.name = "ZohoError";
  }
}

export class ZohoClient {
  private accessToken?: string;
  private expiresAt = 0;
  private readonly accountsUrl: string;
  private readonly apiUrl: string;

  constructor(private readonly config: ZohoConfig) {
    const dc = config.dc ?? "in";
    this.accountsUrl = `https://accounts.zoho.${dc}`;
    this.apiUrl = `https://www.zohoapis.${dc}/crm/${config.apiVersion ?? "v8"}`;
  }

  private async getAccessToken(): Promise<string> {
    if (this.accessToken && Date.now() < this.expiresAt - 60_000) return this.accessToken;

    const res = await fetch(`${this.accountsUrl}/oauth/v2/token`, {
      method: "POST",
      body: new URLSearchParams({
        grant_type: "refresh_token",
        client_id: this.config.clientId,
        client_secret: this.config.clientSecret,
        refresh_token: this.config.refreshToken,
      }),
    });
    const data = (await res.json()) as {
      access_token?: string;
      expires_in?: number;
      error?: string;
    };
    if (!res.ok || !data.access_token) {
      throw new ZohoError(
        `Zoho token refresh failed: ${data.error ?? res.status}`,
        res.status,
        data,
      );
    }
    this.accessToken = data.access_token;
    this.expiresAt = Date.now() + (data.expires_in ?? 3600) * 1000;
    return this.accessToken;
  }

  async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const token = await this.getAccessToken();
    const res = await fetch(`${this.apiUrl}${path}`, {
      ...init,
      headers: {
        Authorization: `Zoho-oauthtoken ${token}`,
        "Content-Type": "application/json",
        ...init.headers,
      },
    });
    if (res.status === 204) return { data: [] } as T;
    const body = (await res.json()) as T;
    if (!res.ok) throw new ZohoError(`Zoho API ${res.status} on ${path}`, res.status, body);
    return body;
  }

  /** Create (or update, matched on Email) a lead. Returns the Zoho record id. */
  async upsertLead(lead: ZohoLead): Promise<string> {
    const body = await this.request<{ data: ZohoRecordResult[] }>("/Leads/upsert", {
      method: "POST",
      body: JSON.stringify({ data: [lead], duplicate_check_fields: ["Email"] }),
    });
    const result = body.data[0];
    if (!result || result.status !== "success" || !result.details.id) {
      throw new ZohoError(`Zoho lead upsert failed: ${result?.message ?? "no result"}`, 400, body);
    }
    return result.details.id;
  }

  async listLeads(page = 1, perPage = 50) {
    const params = new URLSearchParams({
      fields: "First_Name,Last_Name,Email,Company,Lead_Source,Created_Time",
      page: String(page),
      per_page: String(perPage),
    });
    return this.request<{ data: Array<Record<string, unknown>>; info?: unknown }>(
      `/Leads?${params}`,
    );
  }
}
