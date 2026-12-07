import {
  ACCESS_TYPES,
  APPROVAL_POLICIES,
  type AccessGrant,
  type AccessType,
  type AppListItem,
  type ApprovalPolicy,
  type ClientType,
  type Resource,
} from "#lib/api.js";

/**
 * How projects get one type of access: by request (with an approval), "all" when it's granted to
 * all projects, or "none" when it isn't offered.
 */
export type RuleChoice = ApprovalPolicy | "none" | "all";
export type Choices = Record<AccessType, RuleChoice>;

export const CHOICES: { value: RuleChoice; label: string }[] = [
  { value: "none", label: "Not offered" },
  ...APPROVAL_POLICIES.map(({ value, label }) => ({ value, label })),
  { value: "all", label: "All projects" },
];

// Friendly presets. They only cover access types with a signed-in user; "autonomous" is left
// as-is and only set from the advanced controls.
export type Audience = "nobody" | "server" | "any";
export const PRESET_TYPES: AccessType[] = ["public", "authenticated", "delegated"];

export const AUDIENCES: {
  value: Audience;
  label: string;
  description: string;
  types: AccessType[];
}[] = [
  {
    value: "nobody",
    label: "None",
    description: "Only projects you link.",
    types: [],
  },
  {
    value: "any",
    label: "All apps",
    description: "Browser, mobile, command-line, and server apps.",
    types: ["public", "authenticated", "delegated"],
  },
  {
    value: "server",
    label: "Only apps with a server",
    description: "Apps with a backend server, and other APIs acting for a signed-in user.",
    types: ["authenticated", "delegated"],
  },
];

// For access that always includes some apps, so "None" isn't an option.
export const GRANT_AUDIENCES = AUDIENCES.filter((a) => a.value !== "nobody");

/** The approval choices, worded for radio cards. */
export const APPROVAL_OPTIONS = APPROVAL_POLICIES.map((p) => ({
  value: p.value,
  label: p.option,
  description: p.description,
}));

/** Who an API is open to. */
export type AccessMode = "granted" | "request" | "all";

export const ACCESS_MODES: {
  value: AccessMode;
  label: string;
  description: string;
}[] = [
  {
    value: "granted",
    label: "Only projects I link",
    description: "Nobody else can use or request access to this API.",
  },
  {
    value: "request",
    label: "Projects that request access",
    description: "Projects can ask to use this API.",
  },
  {
    value: "all",
    label: "All projects",
    description: "Every project, including ones created later, can use this API without asking.",
  },
];

/**
 * Answers to the preset questions. `access` is "" when the current rules don't fit a preset.
 * `self` is whether the API's own project is linked to it, for `selfAudience`; that is "" when the
 * project's links don't match an audience.
 */
export interface PresetAnswers {
  access: AccessMode | "";
  audience: Audience;
  approval: ApprovalPolicy;
  self: boolean;
  selfAudience: Audience | "";
}

export const defaultAnswers = (): PresetAnswers => ({
  access: "granted",
  audience: "any",
  approval: "require_approval",
  self: false,
  selfAudience: "any",
});

/** The audience matching a project's links to its own API, or "" when none does. */
export function selfAudienceFor(types: AccessType[]): Audience | "" {
  const audience = types.length > 0 ? audienceFor(types) : null;
  return audience && audience !== "nobody" ? audience : "";
}

/** A preset. Null fields are ones its access mode doesn't use. */
export interface Preset {
  access: AccessMode;
  audience: Audience | null;
  approval: ApprovalPolicy | null;
}

export function emptyChoices(): Choices {
  return Object.fromEntries(ACCESS_TYPES.map((t) => [t.value, "none"])) as Choices;
}

/** An API's choices. Access granted to all projects makes any rule for that type moot. */
export function choicesFor(
  resource: Resource | null | undefined,
  grants: AccessGrant[] = [],
): Choices {
  const result = emptyChoices();
  for (const policy of resource?.access_policies ?? []) {
    result[policy.access_type] = policy.approval;
  }
  for (const type of resource ? openTypesFor(resource, grants) : []) {
    result[type] = "all";
  }
  return result;
}

/**
 * The audience whose signed-in access types exactly match `types`, or null when none does.
 * Autonomous access is ignored, since no audience covers it.
 */
export function audienceFor(types: AccessType[]): Audience | null {
  const signedIn = PRESET_TYPES.filter((t) => types.includes(t));
  return (
    AUDIENCES.find(
      (a) => a.types.length === signedIn.length && a.types.every((t) => signedIn.includes(t)),
    )?.value ?? null
  );
}

/** The preset matching these choices, or null when they only fit the advanced controls. */
export function presetFor(choices: Choices): Preset | null {
  const offered = PRESET_TYPES.filter((t) => choices[t] !== "none");
  if (offered.length === 0) {
    return { access: "granted", audience: null, approval: null };
  }
  const picked = new Set(offered.map((t) => choices[t]));
  const audience = audienceFor(offered);
  if (picked.size !== 1 || !audience) {
    return null;
  }
  const [choice] = picked;
  return choice === "all"
    ? { access: "all", audience, approval: null }
    : { access: "request", audience, approval: choice as ApprovalPolicy };
}

// A card around each radio item. Cards nested in a disabled card aren't faded a second time.
export const OPTION_CARD_CLASS =
  "rounded-md border has-[>label_:disabled]:opacity-50 in-data-option:opacity-100!";

// The clickable part of a card.
export const OPTION_LABEL_CLASS =
  "cursor-pointer items-start gap-3 p-3 leading-snug has-disabled:cursor-not-allowed";

/**
 * A one-line description of an API's signed-in access rules, or null when only the per-type list
 * fits. Autonomous access isn't covered by presets, so callers show it separately.
 */
export function summarize(resource: Resource): string | null {
  const preset = presetFor(choicesFor(resource));
  if (!preset?.approval) {
    return null;
  }
  const audience = AUDIENCES.find((a) => a.value === preset.audience)?.label;
  const approval = approvalLabel(preset.approval);
  return `${audience} · ${approval}`;
}

/** The access types on an API that are granted to all projects. */
export function openTypesFor(resource: Resource, grants: AccessGrant[]): AccessType[] {
  return grants
    .filter((g) => g.any_app && g.resource.resource_id === resource.resource_id)
    .map((g) => g.access_type);
}

/** The grants an API's own project holds on it. */
export function selfGrantsFor(resource: Resource, grants: AccessGrant[]): AccessGrant[] {
  return grants.filter(
    (g) =>
      g.resource.resource_id === resource.resource_id && g.app?.app_id === g.resource_app.app_id,
  );
}

/** The access type an app of each client type needs to call an API as a signed-in user. */
const CLIENT_ACCESS: Record<ClientType, AccessType> = {
  confidential: "authenticated",
  public: "public",
};

/**
 * The access types a project's own apps need on one of its APIs but aren't granted, either to the
 * project or to all projects. Empty when the project has no apps.
 */
export function missingOwnAccess(
  app: AppListItem,
  resource: Resource,
  grants: AccessGrant[],
): AccessType[] {
  const needed = new Set(app.clients.map((c) => CLIENT_ACCESS[c.client_type]));
  const granted = grants
    .filter(
      (g) =>
        g.resource.resource_id === resource.resource_id &&
        (g.any_app || g.app?.app_id === app.app_id),
    )
    .map((g) => g.access_type);
  return [...needed].filter((t) => !granted.includes(t)).sort((a, b) => order(a) - order(b));
}

/** Describes access granted to all projects, or null when it doesn't match a preset. */
export function summarizeOpen(openTypes: AccessType[]): string | null {
  const audience = audienceFor(openTypes);
  if (!audience || audience === "nobody") {
    return null;
  }
  return `${AUDIENCES.find((a) => a.value === audience)?.label} · All projects`;
}

/** An access type's position in ACCESS_TYPES, for sorting. */
export const accessTypeOrder = (t: AccessType) => ACCESS_TYPES.findIndex((a) => a.value === t);
const order = accessTypeOrder;

/** An API's rules in ACCESS_TYPES order. */
export function sortedPolicies(resource: Resource) {
  return [...resource.access_policies].sort((a, b) => order(a.access_type) - order(b.access_type));
}

export const accessTypeLabel = (value: AccessType) =>
  ACCESS_TYPES.find((t) => t.value === value)?.label ?? value;
export const approvalLabel = (value: ApprovalPolicy) =>
  APPROVAL_POLICIES.find((p) => p.value === value)?.label ?? value;
export const choiceLabel = (value: RuleChoice) =>
  CHOICES.find((c) => c.value === value)?.label ?? value;
