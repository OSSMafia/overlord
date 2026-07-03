import {
  ACCESS_SUBJECT_TYPES,
  ACCESS_TARGET_TYPES,
  APP_ROLES,
  BILLING_CYCLES,
  CLOUD_PROVIDERS,
  CONTRACT_ENTITY_TYPES,
  DEP_SOURCES,
  DOC_TYPES,
  ENGAGEMENT_TYPES,
  ENTITY_STATUS,
  INTEGRATION_KINDS,
  LICENSE_CATEGORIES,
  NOTIFICATION_CHANNELS,
  NOTIFICATION_TYPES,
  REVIEW_STATUS,
  SECRET_STORAGE,
  SEVERITIES,
  VULN_SOURCES,
  VULN_STATUS,
} from '@overlord/core';
import { pgEnum, timestamp, uuid } from 'drizzle-orm/pg-core';

/** Postgres enums, derived from the shared @overlord/core enum tuples. */
export const appRoleEnum = pgEnum('app_role', APP_ROLES);
export const entityStatusEnum = pgEnum('entity_status', ENTITY_STATUS);
export const billingCycleEnum = pgEnum('billing_cycle', BILLING_CYCLES);
export const engagementTypeEnum = pgEnum('engagement_type', ENGAGEMENT_TYPES);
export const cloudProviderEnum = pgEnum('cloud_provider', CLOUD_PROVIDERS);
export const docTypeEnum = pgEnum('doc_type', DOC_TYPES);
export const contractEntityTypeEnum = pgEnum('contract_entity_type', CONTRACT_ENTITY_TYPES);
export const accessSubjectTypeEnum = pgEnum('access_subject_type', ACCESS_SUBJECT_TYPES);
export const accessTargetTypeEnum = pgEnum('access_target_type', ACCESS_TARGET_TYPES);
export const vulnSourceEnum = pgEnum('vuln_source', VULN_SOURCES);
export const severityEnum = pgEnum('severity', SEVERITIES);
export const vulnStatusEnum = pgEnum('vuln_status', VULN_STATUS);
export const depSourceEnum = pgEnum('dep_source', DEP_SOURCES);
export const licenseCategoryEnum = pgEnum('license_category', LICENSE_CATEGORIES);
export const notificationChannelEnum = pgEnum('notification_channel', NOTIFICATION_CHANNELS);
export const notificationTypeEnum = pgEnum('notification_type', NOTIFICATION_TYPES);
export const integrationKindEnum = pgEnum('integration_kind', INTEGRATION_KINDS);
export const secretStorageEnum = pgEnum('secret_storage', SECRET_STORAGE);
export const reviewStatusEnum = pgEnum('review_status', REVIEW_STATUS);

/** Primary key: random UUID generated in Postgres. */
export const pk = () => uuid('id').primaryKey().defaultRandom();

/** Standard created_at / updated_at columns (timestamptz). */
export const timestamps = {
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
};
