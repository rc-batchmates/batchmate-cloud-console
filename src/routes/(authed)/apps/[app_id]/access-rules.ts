import {
  ACCESS_TYPES,
  APPROVAL_POLICIES,
  type AccessType,
  type ApprovalPolicy,
  type Resource,
} from "#lib/api.js";

/** A rule's approval, or "none" when the access type isn't offered. */
export type RuleChoice = ApprovalPolicy | "none";
export type Choices = Record<AccessType, RuleChoice>;

export const CHOICES: { value: RuleChoice; label: string }[] = [
  { value: "none", label: "Not offered" },
  ...APPROVAL_POLICIES.map(({ value, label }) => ({ value, label })),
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
    label: "Nobody",
    description: "Only projects you grant access to.",
    types: [],
  },
  {
    value: "any",
    label: "Any app",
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

export interface Preset {
  audience: Audience;
  approval: ApprovalPolicy | null;
}

export function emptyChoices(): Choices {
  return Object.fromEntries(ACCESS_TYPES.map((t) => [t.value, "none"])) as Choices;
}

export function choicesFor(resource: Resource | null | undefined): Choices {
  const result = emptyChoices();
  for (const policy of resource?.access_policies ?? []) {
    result[policy.access_type] = policy.approval;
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
    return { audience: "nobody", approval: null };
  }
  const approvals = new Set(offered.map((t) => choices[t]));
  if (approvals.size !== 1) {
    return null;
  }
  const approval = [...approvals][0] as ApprovalPolicy;
  const audience = audienceFor(offered);
  return audience ? { audience, approval } : null;
}

// A selectable card around each radio item; highlighted when its item is checked.
export const OPTION_CLASS =
  "cursor-pointer items-start gap-3 rounded-md border p-3 has-[[aria-checked=true]]:border-primary has-[[aria-checked=true]]:bg-accent/50 leading-snug has-disabled:cursor-not-allowed has-disabled:opacity-50";

/**
 * A one-line description of an API's signed-in access rules, or null when only the per-type list
 * fits. Autonomous access isn't covered by presets, so callers show it separately.
 */
export function summarize(resource: Resource): string | null {
  const preset = presetFor(choicesFor(resource));
  if (!preset || preset.audience === "nobody" || !preset.approval) {
    return null;
  }
  const audience = AUDIENCES.find((a) => a.value === preset.audience)?.label;
  const approval = approvalLabel(preset.approval);
  return `${audience} · ${approval}`;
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
