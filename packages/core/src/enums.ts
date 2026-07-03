/**
 * Canonical enum values shared across the DB schema, zod validation, and UI.
 * Keep these as the single source of truth; the Drizzle schema references them.
 */

export const APP_ROLES = ['owner', 'admin', 'editor', 'viewer'] as const;
export type AppRole = (typeof APP_ROLES)[number];

export const ENTITY_STATUS = ['active', 'inactive', 'archived'] as const;
export type EntityStatus = (typeof ENTITY_STATUS)[number];

export const BILLING_CYCLES = ['monthly', 'quarterly', 'annual', 'one_time'] as const;
export type BillingCycle = (typeof BILLING_CYCLES)[number];

export const ENGAGEMENT_TYPES = ['fixed', 'ongoing'] as const;
export type EngagementType = (typeof ENGAGEMENT_TYPES)[number];

export const CLOUD_PROVIDERS = [
  'azure',
  'aws',
  'digitalocean',
  'gcp',
  'cloudflare',
  'other',
] as const;
export type CloudProvider = (typeof CLOUD_PROVIDERS)[number];

export const DOC_TYPES = ['MSA', 'SOW', 'NDA', 'order_form', 'amendment', 'other'] as const;
export type DocType = (typeof DOC_TYPES)[number];

export const CONTRACT_ENTITY_TYPES = ['vendor', 'contractor'] as const;
export type ContractEntityType = (typeof CONTRACT_ENTITY_TYPES)[number];

export const ACCESS_SUBJECT_TYPES = ['internal_person', 'external_person'] as const;
export type AccessSubjectType = (typeof ACCESS_SUBJECT_TYPES)[number];

export const ACCESS_TARGET_TYPES = ['system', 'subscription'] as const;
export type AccessTargetType = (typeof ACCESS_TARGET_TYPES)[number];

export const VULN_SOURCES = ['github', 'osv', 'defender'] as const;
export type VulnSource = (typeof VULN_SOURCES)[number];

export const SEVERITIES = ['low', 'medium', 'high', 'critical'] as const;
export type Severity = (typeof SEVERITIES)[number];

/** Ordinal ranking so we can compare/threshold severities. */
export const SEVERITY_RANK: Record<Severity, number> = {
  low: 1,
  medium: 2,
  high: 3,
  critical: 4,
};

export const VULN_STATUS = ['open', 'dismissed', 'resolved'] as const;
export type VulnStatus = (typeof VULN_STATUS)[number];

export const DEP_SOURCES = ['sbom', 'dependabot'] as const;
export type DepSource = (typeof DEP_SOURCES)[number];

export const LICENSE_CATEGORIES = [
  'permissive',
  'weak_copyleft',
  'strong_copyleft',
  'network_copyleft',
  'proprietary',
  'unknown',
] as const;
export type LicenseCategory = (typeof LICENSE_CATEGORIES)[number];

export const NOTIFICATION_CHANNELS = ['in_app', 'email', 'teams'] as const;
export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number];

export const NOTIFICATION_TYPES = [
  'cve_new',
  'renewal_due',
  'contract_expiring',
  'seat_overallocated',
  'access_review',
  'system',
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const INTEGRATION_KINDS = [
  'github',
  'temporal',
  'email',
  'blob',
  'claude',
  'teams',
] as const;
export type IntegrationKind = (typeof INTEGRATION_KINDS)[number];

export const REVIEW_STATUS = ['pending', 'running', 'complete', 'failed'] as const;
export type ReviewStatus = (typeof REVIEW_STATUS)[number];

/** Where an integration secret physically lives. */
export const SECRET_STORAGE = ['db_encrypted', 'key_vault'] as const;
export type SecretStorage = (typeof SECRET_STORAGE)[number];
