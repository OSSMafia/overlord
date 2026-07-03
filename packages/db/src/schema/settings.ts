import { relations } from 'drizzle-orm';
import {
  boolean,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { integrationKindEnum, pk, secretStorageEnum, timestamps } from './_shared';
import { appUsers } from './identity';

/**
 * Key/value application settings (singleton-ish). Non-secret operational config
 * managed at runtime via the Settings UI: cve_alert_min_severity,
 * graph_sender_address, reporting_currency, initialized_at.
 */
export const appSettings = pgTable('app_settings', {
  key: varchar('key', { length: 120 }).primaryKey(),
  value: jsonb('value').notNull(),
  updatedById: uuid('updated_by_id').references(() => appUsers.id, { onDelete: 'set null' }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

/** One row per integration kind (github/temporal/email/blob). Non-secret config. */
export const integrations = pgTable(
  'integrations',
  {
    id: pk(),
    kind: integrationKindEnum('kind').notNull(),
    enabled: boolean('enabled').notNull().default(false),
    config: jsonb('config').notNull().default({}),
    updatedById: uuid('updated_by_id').references(() => appUsers.id, { onDelete: 'set null' }),
    ...timestamps,
  },
  (t) => [uniqueIndex('integrations_kind_uq').on(t.kind)],
);

/**
 * A named secret for an integration. `storage` selects the backend:
 *  - db_encrypted → `ciphertext` holds the AES-GCM payload.
 *  - key_vault    → `keyVaultSecret` holds the Key Vault secret name.
 */
export const integrationSecrets = pgTable(
  'integration_secrets',
  {
    id: pk(),
    integrationId: uuid('integration_id')
      .notNull()
      .references(() => integrations.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 120 }).notNull(),
    storage: secretStorageEnum('storage').notNull(),
    ciphertext: text('ciphertext'),
    keyVaultSecret: varchar('key_vault_secret', { length: 200 }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('integration_secrets_uq').on(t.integrationId, t.name)],
);

export const integrationsRelations = relations(integrations, ({ many }) => ({
  secrets: many(integrationSecrets),
}));

export const integrationSecretsRelations = relations(integrationSecrets, ({ one }) => ({
  integration: one(integrations, {
    fields: [integrationSecrets.integrationId],
    references: [integrations.id],
  }),
}));
