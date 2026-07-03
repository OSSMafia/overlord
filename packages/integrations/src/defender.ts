import type { Severity } from '@overlord/core';

/**
 * Microsoft Defender for Cloud — container image vulnerability findings.
 *
 * Results are read from Azure Resource Graph (KQL over the
 * `securityresources` table, `microsoft.security/assessments/subassessments`)
 * via `@azure/arm-resourcegraph` + `@azure/identity`. Auth via managed identity.
 */

export interface DefenderConfig {
  subscriptionId: string;
  tenantId: string;
  clientId?: string;
}

export interface ContainerFinding {
  registry: string;
  repository: string;
  digest: string;
  tag?: string;
  externalId: string; // CVE
  severity: Severity;
  packageName?: string;
  fixedVersion?: string;
  title: string;
  url?: string;
}

export interface DefenderClient {
  /** All open image-scan findings across the subscription's registries. */
  listContainerFindings(): Promise<ContainerFinding[]>;
}

/**
 * KQL used against Azure Resource Graph to pull image-scan sub-assessments.
 * Kept here so the query is versioned alongside the parsing code.
 */
export const CONTAINER_FINDINGS_KQL = String.raw`
securityresources
| where type == "microsoft.security/assessments/subassessments"
| where properties.additionalData.assessedResourceType == "ContainerRegistryVulnerability"
| extend severity = tostring(properties.status.severity)
| extend cve = tostring(properties.id)
| extend ad = properties.additionalData
| extend registry = tostring(ad.registryHost)
| extend repository = tostring(ad.repositoryName)
| extend digest = tostring(ad.imageDigest)
| extend fixedVersion = tostring(ad.fixedVersion)
| extend pkg = tostring(ad.packageName)
| extend title = tostring(properties.displayName)
| project id, cve, severity, registry, repository, digest, fixedVersion, pkg, title
`;

interface FindingRow {
  cve?: string;
  severity?: string;
  registry?: string;
  repository?: string;
  digest?: string;
  fixedVersion?: string;
  pkg?: string;
  title?: string;
}

/**
 * Create a Defender client backed by Azure Resource Graph. Reads image-scan
 * sub-assessments across the subscription. Requires the identity to have reader
 * access and Defender for Containers enabled.
 */
export function createDefenderClient(config: DefenderConfig): DefenderClient {
  return {
    async listContainerFindings() {
      const { ResourceGraphClient } = await import('@azure/arm-resourcegraph');
      const { DefaultAzureCredential } = await import('@azure/identity');
      const client = new ResourceGraphClient(new DefaultAzureCredential());

      const findings: ContainerFinding[] = [];
      let skipToken: string | undefined;
      do {
        const res = await client.resources({
          subscriptions: [config.subscriptionId],
          query: CONTAINER_FINDINGS_KQL,
          options: { skipToken, resultFormat: 'objectArray' },
        });
        for (const row of (res.data as FindingRow[]) ?? []) {
          if (!row.registry || !row.repository || !row.cve) continue;
          findings.push({
            registry: row.registry,
            repository: row.repository,
            digest: row.digest ?? '',
            externalId: row.cve,
            severity: mapSeverity(row.severity ?? 'medium'),
            packageName: row.pkg,
            fixedVersion: row.fixedVersion,
            title: row.title ?? row.cve,
          });
        }
        skipToken = res.skipToken;
      } while (skipToken);

      return findings;
    },
  };
}

export function mapSeverity(raw: string): Severity {
  switch (raw.toLowerCase()) {
    case 'critical':
      return 'critical';
    case 'high':
      return 'high';
    case 'low':
      return 'low';
    default:
      return 'medium';
  }
}

export function assertDefenderConfig(env: NodeJS.ProcessEnv): DefenderConfig {
  const subscriptionId = env.AZURE_SUBSCRIPTION_ID;
  const tenantId = env.AZURE_TENANT_ID;
  if (!subscriptionId || !tenantId) {
    throw new Error('Defender is not configured (need AZURE_SUBSCRIPTION_ID and AZURE_TENANT_ID).');
  }
  return { subscriptionId, tenantId, clientId: env.AZURE_CLIENT_ID };
}
