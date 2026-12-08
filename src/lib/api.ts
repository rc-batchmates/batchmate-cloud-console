import { getSession } from "#lib/session.js";

type Fetch = typeof globalThis.fetch;

export type ClientType = "confidential" | "public";

export interface User {
  user_id: string;
  claims: Record<string, unknown>;
}

export interface Idp {
  idp_id: string;
  name: string;
  redirect_uri: string;
}

export interface AppIdp {
  idp_id: string;
  name: string;
  client_id: string;
}

export interface Client {
  client_type: ClientType;
  name: string;
  client_id: string;
  redirect_uris: string[];
  start_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface ClientWithSecret extends Client {
  client_secret: string | null;
}

export interface Resource {
  resource_id: string;
  name: string;
  uri: string;
  access_policies: ResourcePolicy[];
  created_at: string;
  updated_at: string;
}

export interface App {
  app_id: string;
  slug: string;
  name: string;
}

export interface AppListItem extends App {
  owners: User[];
  idps: AppIdp[];
  clients: Client[];
  resources: Resource[];
  created_at: string;
  updated_at: string;
}

export interface Owner {
  user_id: string;
  name: string | null;
  pronouns: string | null;
}

export interface CatalogClient {
  client_id: string;
  name: string;
  start_url: string | null;
}

/** Mirrors `CatalogGrantView` in `console_app/catalog_schema.py`. Only grants to all projects. */
export interface CatalogGrant {
  grant_id: string;
  access_type: AccessType;
  any_app: boolean;
}

export interface CatalogResource extends Resource {
  access_grants: CatalogGrant[];
}

export interface CatalogApp extends App {
  owners: Owner[];
  clients: CatalogClient[];
  resources: CatalogResource[];
  created_at: string;
  updated_at: string;
}

/** Mirrors the `Slug` pattern in `console_app/app_schema.py`. */
export const SLUG_PATTERN = "[a-z0-9]+(-[a-z0-9]+)*";
export const SLUG_MAX_LENGTH = 64;

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

interface ValidationIssue {
  loc?: (string | number)[];
  msg?: string;
}

function errorMessage(status: number, body: unknown): string {
  const detail = (body as { detail?: unknown } | null)?.detail;
  if (typeof detail === "string") {
    return detail;
  }
  if (Array.isArray(detail)) {
    return (detail as ValidationIssue[])
      .map((issue) => {
        const loc = (issue.loc ?? []).filter((part) => part !== "body").join(".");
        return loc ? `${loc}: ${issue.msg}` : (issue.msg ?? "invalid value");
      })
      .join("; ");
  }
  return `request failed (${status})`;
}

async function request<T>(fetch: Fetch, method: string, path: string, body?: unknown): Promise<T> {
  const send = () =>
    fetch(path, {
      method,
      credentials: "same-origin",
      headers: body === undefined ? undefined : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  let response = await send();
  // The access token may have expired; refresh it through the session
  // endpoint (the only place refreshes happen) and retry once.
  if (response.status === 401 && (await getSession())) {
    response = await send();
  }
  if (!response.ok) {
    const errorBody: unknown = await response.json().catch(() => null);
    throw new ApiError(response.status, errorMessage(response.status, errorBody));
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

const app = (appId: string) => `/api/apps/${encodeURIComponent(appId)}`;

export async function listIdps(fetch: Fetch): Promise<Idp[]> {
  const { identity_providers } = await request<{ identity_providers: Idp[] }>(
    fetch,
    "GET",
    "/api/identity-providers",
  );
  return identity_providers;
}

export async function listApps(fetch: Fetch): Promise<AppListItem[]> {
  const { apps } = await request<{ apps: AppListItem[] }>(fetch, "GET", "/api/apps");
  return apps;
}

export async function listCatalog(fetch: Fetch): Promise<CatalogApp[]> {
  const { apps } = await request<{ apps: CatalogApp[] }>(fetch, "GET", "/api/catalog/apps");
  return apps;
}

export function getCatalogApp(fetch: Fetch, appSlug: string): Promise<CatalogApp> {
  return request(fetch, "GET", `/api/catalog/apps/${encodeURIComponent(appSlug)}`);
}

export function describeOwner(owner: Owner): string {
  const { name, pronouns } = owner;
  if (!name) {
    return owner.user_id;
  }
  return `${name} ${pronouns ? `(${pronouns})` : ""}`;
}

export function isOwnedBy(app: { owners: { user_id: string }[] }, userId: string): boolean {
  return app.owners.some((owner) => owner.user_id === userId);
}

export function describeUser(user: User): string {
  const { name, pronouns } = user.claims;
  if (!name) {
    return user.user_id;
  }
  return `${name} ${pronouns ? `(${pronouns})` : ""}`;
}

/** Suggests a slug that no project uses yet. The slug is not reserved. */
export async function generateAppSlug(): Promise<string> {
  const { slug } = await request<{ slug: string }>(fetch, "GET", "/api/apps/slug");
  return slug;
}

export function createApp(body: { slug: string; name: string }): Promise<App> {
  return request(fetch, "POST", "/api/apps", body);
}

export function updateApp(appId: string, body: { slug?: string; name?: string }): Promise<App> {
  return request(fetch, "PATCH", app(appId), body);
}

export function deleteApp(appId: string): Promise<void> {
  return request(fetch, "DELETE", app(appId));
}

export function putAppIdp(
  appId: string,
  idpId: string,
  body: { client_id: string; client_secret: string },
): Promise<AppIdp> {
  return request(fetch, "PUT", `${app(appId)}/idps/${encodeURIComponent(idpId)}`, body);
}

export function deleteAppIdp(appId: string, idpId: string): Promise<void> {
  return request(fetch, "DELETE", `${app(appId)}/idps/${encodeURIComponent(idpId)}`);
}

export function createClient(
  appId: string,
  body: {
    client_type: ClientType;
    name: string;
    redirect_uris: string[];
    start_url?: string | null;
  },
): Promise<ClientWithSecret> {
  return request(fetch, "POST", `${app(appId)}/clients`, body);
}

export function updateClient(
  appId: string,
  clientId: string,
  body: { name?: string; redirect_uris?: string[]; start_url?: string | null },
): Promise<Client> {
  return request(fetch, "PATCH", `${app(appId)}/clients/${encodeURIComponent(clientId)}`, body);
}

export function rotateClientSecret(appId: string, clientId: string): Promise<ClientWithSecret> {
  return request(
    fetch,
    "POST",
    `${app(appId)}/clients/${encodeURIComponent(clientId)}/client-secret`,
  );
}

export function deleteClient(appId: string, clientId: string): Promise<void> {
  return request(fetch, "DELETE", `${app(appId)}/clients/${encodeURIComponent(clientId)}`);
}

export function createResource(
  appId: string,
  body: { name: string; uri: string },
): Promise<Resource> {
  return request(fetch, "POST", `${app(appId)}/resources`, body);
}

export function updateResource(
  appId: string,
  resourceId: string,
  body: { name?: string; uri?: string },
): Promise<Resource> {
  return request(fetch, "PATCH", `${app(appId)}/resources/${encodeURIComponent(resourceId)}`, body);
}

export function deleteResource(appId: string, resourceId: string): Promise<void> {
  return request(fetch, "DELETE", `${app(appId)}/resources/${encodeURIComponent(resourceId)}`);
}

export type AccessType = "authenticated" | "autonomous" | "delegated" | "public";

export const ACCESS_TYPES: { value: AccessType; label: string; description: string }[] = [
  {
    value: "authenticated",
    label: "Confidential clients",
    description: "A signed-in user, through an app with a backend server",
  },
  {
    value: "public",
    label: "Public clients",
    description: "A signed-in user, through a browser, mobile, or command-line app",
  },
  {
    value: "delegated",
    label: "Delegated",
    description: "Another API calling on a signed-in user's behalf",
  },
  {
    value: "autonomous",
    label: "Autonomous",
    description: "An app acting on its own, with no signed-in user",
  },
];

export type ApprovalPolicy = "auto_approve" | "require_approval";

/** `label` is the short form for selects and summaries; `option` heads the preset radio card. */
export const APPROVAL_POLICIES: {
  value: ApprovalPolicy;
  label: string;
  option: string;
  description: string;
}[] = [
  {
    value: "require_approval",
    label: "Require review",
    option: "Review each request",
    description: "Projects ask for access, and you approve or deny each request.",
  },
  {
    value: "auto_approve",
    label: "Auto-link",
    option: "Link automatically",
    description: "Projects can link to this API with no review.",
  },
];

/** Mirrors `ResourcePolicyView` in `console_app/app_schema.py`. */
export interface ResourcePolicy {
  policy_id: string;
  resource_id: string;
  access_type: AccessType;
  approval: ApprovalPolicy;
  created_at: string;
  updated_at: string;
}

export function createResourcePolicy(body: {
  resource_id: string;
  access_type: AccessType;
  approval: ApprovalPolicy;
}): Promise<ResourcePolicy> {
  return request(fetch, "POST", "/api/policy/resource-policies", body);
}

export function updateResourcePolicy(
  policyId: string,
  body: { approval: ApprovalPolicy },
): Promise<ResourcePolicy> {
  return request(
    fetch,
    "PATCH",
    `/api/policy/resource-policies/${encodeURIComponent(policyId)}`,
    body,
  );
}

export function deleteResourcePolicy(policyId: string): Promise<void> {
  return request(fetch, "DELETE", `/api/policy/resource-policies/${encodeURIComponent(policyId)}`);
}

export interface AccessResource {
  resource_id: string;
  name: string;
  uri: string;
}

/** Mirrors `AccessGrantView` in `console_app/policy_schema.py`. */
export interface AccessGrant {
  grant_id: string;
  access_type: AccessType;
  any_app: boolean;
  app: App | null;
  resource_app: App;
  resource: AccessResource;
  created_at: string;
  updated_at: string;
}

export async function listAccessGrants(
  fetch: Fetch,
  filters: { app_id?: string; resource_id?: string; resource_app_id?: string },
): Promise<AccessGrant[]> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined) {
      params.set(key, value);
    }
  }
  const { access_grants } = await request<{ access_grants: AccessGrant[] }>(
    fetch,
    "GET",
    `/api/policy/access-grants?${params}`,
  );
  return access_grants;
}

export function createAccessGrant(
  body: ({ app_id: string } | { any_app: true }) & {
    resource_id: string;
    access_type: AccessType;
  },
): Promise<AccessGrant> {
  return request(fetch, "POST", "/api/policy/access-grants", body);
}

export function deleteAccessGrant(grantId: string): Promise<void> {
  return request(fetch, "DELETE", `/api/policy/access-grants/${encodeURIComponent(grantId)}`);
}

export function deleteAppOwner(appId: string, ownerUserId: string): Promise<void> {
  return request(fetch, "DELETE", `${app(appId)}/owners/${encodeURIComponent(ownerUserId)}`);
}

export type OwnerInviteStatus = "pending" | "accepted" | "declined" | "cancelled";

/** Mirrors `OwnerInviteView` in `console_app/invite_schema.py`. */
export interface OwnerInvite {
  invite_id: string;
  status: OwnerInviteStatus;
  app: App;
  invitee: Owner;
  invited_by: Owner;
  decided_by: Owner | null;
  decided_at: string | null;
  created_at: string;
  updated_at: string;
}

/** Lists invites for an app the user owns, or the user's received invites when `appId` is omitted. */
export async function listOwnerInvites(fetch: Fetch, appId?: string): Promise<OwnerInvite[]> {
  const params = new URLSearchParams(appId === undefined ? {} : { app_id: appId });
  const { owner_invites } = await request<{ owner_invites: OwnerInvite[] }>(
    fetch,
    "GET",
    `/api/owner-invites?${params}`,
  );
  return owner_invites;
}

export function createOwnerInvite(body: { app_id: string; user_id: string }): Promise<OwnerInvite> {
  return request(fetch, "POST", "/api/owner-invites", body);
}

export function cancelOwnerInvite(inviteId: string): Promise<OwnerInvite> {
  return request(fetch, "POST", `/api/owner-invites/${encodeURIComponent(inviteId)}/cancel`);
}

export function acceptOwnerInvite(inviteId: string): Promise<OwnerInvite> {
  return request(fetch, "POST", `/api/owner-invites/${encodeURIComponent(inviteId)}/accept`);
}

export function declineOwnerInvite(inviteId: string): Promise<OwnerInvite> {
  return request(fetch, "POST", `/api/owner-invites/${encodeURIComponent(inviteId)}/decline`);
}

export async function searchUsers(name: string, limit = 20): Promise<Owner[]> {
  const params = new URLSearchParams({ name, limit: String(limit) });
  const { users } = await request<{ users: Owner[] }>(fetch, "GET", `/api/users?${params}`);
  return users;
}
