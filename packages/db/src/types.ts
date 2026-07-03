import type {
  accessGrants,
  appSettings,
  appUsers,
  containerImages,
  contractors,
  contractorContacts,
  contractorMeetings,
  dependencies,
  documents,
  documentReviews,
  documentVersions,
  engagements,
  externalPeople,
  integrations,
  integrationSecrets,
  internalPeople,
  licenses,
  notifications,
  projects,
  repositories,
  seatAssignments,
  subscriptions,
  systems,
  userPreferences,
  vendors,
  vendorContacts,
  vulnerabilities,
} from './schema/index';

export type AppUser = typeof appUsers.$inferSelect;
export type NewAppUser = typeof appUsers.$inferInsert;
export type InternalPerson = typeof internalPeople.$inferSelect;
export type NewInternalPerson = typeof internalPeople.$inferInsert;

export type Vendor = typeof vendors.$inferSelect;
export type NewVendor = typeof vendors.$inferInsert;
export type VendorContact = typeof vendorContacts.$inferSelect;
export type Subscription = typeof subscriptions.$inferSelect;
export type NewSubscription = typeof subscriptions.$inferInsert;
export type SeatAssignment = typeof seatAssignments.$inferSelect;

export type Contractor = typeof contractors.$inferSelect;
export type NewContractor = typeof contractors.$inferInsert;
export type ContractorContact = typeof contractorContacts.$inferSelect;
export type ExternalPerson = typeof externalPeople.$inferSelect;
export type Engagement = typeof engagements.$inferSelect;
export type NewEngagement = typeof engagements.$inferInsert;

export type System = typeof systems.$inferSelect;
export type NewSystem = typeof systems.$inferInsert;

export type Project = typeof projects.$inferSelect;
export type NewProject = typeof projects.$inferInsert;

export type AccessGrant = typeof accessGrants.$inferSelect;
export type NewAccessGrant = typeof accessGrants.$inferInsert;

export type Document = typeof documents.$inferSelect;
export type NewDocument = typeof documents.$inferInsert;
export type DocumentVersion = typeof documentVersions.$inferSelect;
export type NewDocumentVersion = typeof documentVersions.$inferInsert;
export type DocumentReview = typeof documentReviews.$inferSelect;
export type NewDocumentReview = typeof documentReviews.$inferInsert;
export type ContractorMeeting = typeof contractorMeetings.$inferSelect;
export type NewContractorMeeting = typeof contractorMeetings.$inferInsert;
export type UserPreferences = typeof userPreferences.$inferSelect;

export type Repository = typeof repositories.$inferSelect;
export type Dependency = typeof dependencies.$inferSelect;
export type License = typeof licenses.$inferSelect;
export type Vulnerability = typeof vulnerabilities.$inferSelect;
export type NewVulnerability = typeof vulnerabilities.$inferInsert;
export type ContainerImage = typeof containerImages.$inferSelect;

export type Notification = typeof notifications.$inferSelect;
export type NewNotification = typeof notifications.$inferInsert;

export type AppSetting = typeof appSettings.$inferSelect;
export type Integration = typeof integrations.$inferSelect;
export type NewIntegration = typeof integrations.$inferInsert;
export type IntegrationSecret = typeof integrationSecrets.$inferSelect;
