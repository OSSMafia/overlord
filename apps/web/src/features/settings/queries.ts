import 'server-only';
import type { Severity } from '@overlord/core';
import { settings } from '@overlord/db';

export interface GeneralSettings {
  cveAlertMinSeverity: Severity;
  reportingCurrency: string;
  graphSenderAddress: string;
}

export async function getGeneralSettings(): Promise<GeneralSettings> {
  const [cveAlertMinSeverity, reportingCurrency, graphSenderAddress] = await Promise.all([
    settings.getCveAlertMinSeverity(),
    settings.getReportingCurrency(),
    settings.getGraphSenderAddress(),
  ]);
  return { cveAlertMinSeverity, reportingCurrency, graphSenderAddress: graphSenderAddress ?? '' };
}

export interface GithubStatus {
  enabled: boolean;
  appId: string;
  installationId: string;
  org: string;
  privateKeySet: boolean;
  webhookSecretSet: boolean;
}

export async function getGithubStatus(): Promise<GithubStatus> {
  const integ = await settings.getIntegration('github');
  if (!integ) {
    return {
      enabled: false,
      appId: '',
      installationId: '',
      org: '',
      privateKeySet: false,
      webhookSecretSet: false,
    };
  }
  const cfg = integ.config as Record<string, string | undefined>;
  const [privateKeySet, webhookSecretSet] = await Promise.all([
    settings.hasSecret(integ.id, 'private_key'),
    settings.hasSecret(integ.id, 'webhook_secret'),
  ]);
  return {
    enabled: integ.enabled,
    appId: cfg.appId ?? '',
    installationId: cfg.installationId ?? '',
    org: cfg.org ?? '',
    privateKeySet,
    webhookSecretSet,
  };
}

export async function getSchedules() {
  return settings.loadSchedules();
}

export interface ClaudeStatus {
  model: string;
  apiKeySet: boolean;
  enabled: boolean;
}

export async function getClaudeStatus(): Promise<ClaudeStatus> {
  const integ = await settings.getIntegration('claude');
  const cfg = (integ?.config ?? {}) as Record<string, string | undefined>;
  const apiKeySet = integ ? await settings.hasSecret(integ.id, 'api_key') : false;
  return { model: cfg.model ?? 'claude-opus-4-8', apiKeySet, enabled: !!integ?.enabled };
}

export interface TemporalStatus {
  address: string;
  namespace: string;
  taskQueue: string;
  apiKeySet: boolean;
}

export async function getTemporalStatus(): Promise<TemporalStatus> {
  const integ = await settings.getIntegration('temporal');
  const cfg = (integ?.config ?? {}) as Record<string, string | undefined>;
  const apiKeySet = integ ? await settings.hasSecret(integ.id, 'api_key') : false;
  return {
    address: cfg.address ?? '',
    namespace: cfg.namespace ?? '',
    taskQueue: cfg.taskQueue ?? '',
    apiKeySet,
  };
}

export interface TeamsStatus {
  enabled: boolean;
  webhookUrlSet: boolean;
}

export async function getTeamsStatus(): Promise<TeamsStatus> {
  const integ = await settings.getIntegration('teams');
  const webhookUrlSet = integ ? await settings.hasSecret(integ.id, 'webhook_url') : false;
  return { enabled: !!integ?.enabled, webhookUrlSet };
}
