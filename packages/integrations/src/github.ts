import { createAppAuth } from '@octokit/auth-app';
import type { Severity } from '@overlord/core';
import { Octokit } from 'octokit';

/**
 * GitHub App client. `createGithubClient` wraps Octokit with installation-token
 * auth (App id + private key resolved from settings). The `GithubClient`
 * interface is the contract the worker/web depend on.
 */

export interface GithubAppConfig {
  appId: string;
  privateKey: string;
  installationId: string;
  org: string;
}

export interface RepoSummary {
  githubId: string;
  fullName: string;
  defaultBranch: string;
  visibility: string;
  archived: boolean;
}

export interface RepoMemberSummary {
  login: string;
  permission: string;
}

export interface SbomPackage {
  ecosystem: string;
  name: string;
  version: string;
  licenseSpdx?: string;
  direct: boolean;
}

export interface DependabotAlert {
  externalId: string; // GHSA / CVE
  severity: Severity;
  packageName: string;
  ecosystem: string;
  affectedRange?: string;
  fixedVersion?: string;
  url: string;
  title: string;
}

export interface PullRequestSummary {
  number: number;
  title: string;
  state: 'open' | 'closed';
  author: string;
  url: string;
  createdAt: string;
  updatedAt: string;
  draft: boolean;
  merged: boolean;
}

export interface CollaboratorSummary {
  login: string;
  permission: string;
  avatarUrl?: string;
  htmlUrl?: string;
}

export interface GithubClient {
  listRepositories(): Promise<RepoSummary[]>;
  listRepoMembers(fullName: string): Promise<RepoMemberSummary[]>;
  listPullRequests(
    fullName: string,
    state: 'open' | 'closed' | 'all',
  ): Promise<PullRequestSummary[]>;
  listCollaborators(fullName: string): Promise<CollaboratorSummary[]>;
  /** Remove a collaborator from a repo. Requires Administration: write. */
  removeCollaborator(fullName: string, login: string): Promise<void>;
  /** Dependency graph SBOM for a repo (SPDX). */
  getSbom(fullName: string): Promise<SbomPackage[]>;
  listDependabotAlerts(fullName: string): Promise<DependabotAlert[]>;
}

// GitHub App config is resolved from DB settings (see @overlord/db
// settings.loadGithubConfig), not env — managed via Settings → Integrations.

function splitRepo(fullName: string): { owner: string; repo: string } {
  const [owner, repo] = fullName.split('/');
  if (!owner || !repo) throw new Error(`Invalid repo full name: ${fullName}`);
  return { owner, repo };
}

const DEPABOT_SEVERITY: Record<string, Severity> = {
  low: 'low',
  medium: 'medium',
  moderate: 'medium',
  high: 'high',
  critical: 'critical',
};

/** Create an installation-authenticated GitHub App client. */
export function createGithubClient(config: GithubAppConfig): GithubClient {
  const octokit = new Octokit({
    authStrategy: createAppAuth,
    auth: {
      appId: config.appId,
      privateKey: config.privateKey.replace(/\\n/g, '\n'),
      installationId: config.installationId,
    },
  });

  return {
    async listRepositories() {
      const repos = await octokit.paginate(octokit.rest.repos.listForOrg, {
        org: config.org,
        per_page: 100,
        type: 'all',
      });
      return repos.map((r) => ({
        githubId: String(r.id),
        fullName: r.full_name,
        defaultBranch: r.default_branch ?? 'main',
        visibility: r.visibility ?? (r.private ? 'private' : 'public'),
        archived: !!r.archived,
      }));
    },

    async listRepoMembers(fullName) {
      const cols = await this.listCollaborators(fullName);
      return cols.map((c) => ({ login: c.login, permission: c.permission }));
    },

    async listCollaborators(fullName) {
      const { owner, repo } = splitRepo(fullName);
      const collabs = await octokit.paginate(octokit.rest.repos.listCollaborators, {
        owner,
        repo,
        per_page: 100,
      });
      return collabs.map((c) => ({
        login: c.login,
        permission: c.role_name ?? permissionLabel(c.permissions),
        avatarUrl: c.avatar_url,
        htmlUrl: c.html_url,
      }));
    },

    async removeCollaborator(fullName, login) {
      const { owner, repo } = splitRepo(fullName);
      await octokit.rest.repos.removeCollaborator({ owner, repo, username: login });
    },

    async listPullRequests(fullName, state) {
      const { owner, repo } = splitRepo(fullName);
      const prs = await octokit.paginate(octokit.rest.pulls.list, {
        owner,
        repo,
        state,
        per_page: 100,
      });
      return prs.map((p) => ({
        number: p.number,
        title: p.title,
        state: p.state === 'closed' ? 'closed' : 'open',
        author: p.user?.login ?? 'unknown',
        url: p.html_url,
        createdAt: p.created_at,
        updatedAt: p.updated_at,
        draft: !!p.draft,
        merged: !!p.merged_at,
      }));
    },

    async getSbom(fullName) {
      const { owner, repo } = splitRepo(fullName);
      const { data } = await octokit.rest.dependencyGraph.exportSbom({ owner, repo });
      const sbom = data.sbom;
      const packages = sbom?.packages ?? [];
      // Direct deps = packages a root/manifest element DEPENDS_ON. The SPDX
      // document root (SPDXID / documentDescribes) DESCRIBES the manifest
      // package(s); those in turn DEPENDS_ON the direct dependencies. Everything
      // else is transitive. Fields beyond `packages` aren't in octokit's type.
      const meta = sbom as unknown as {
        SPDXID?: string;
        documentDescribes?: string[];
        relationships?: {
          spdxElementId: string;
          relationshipType: string;
          relatedSpdxElement: string;
        }[];
      };
      const relationships = meta?.relationships ?? [];
      const roots = new Set<string>(
        [meta?.SPDXID, ...(meta?.documentDescribes ?? [])].filter(Boolean) as string[],
      );
      for (const rel of relationships) {
        if (rel.relationshipType === 'DESCRIBES' && roots.has(rel.spdxElementId)) {
          roots.add(rel.relatedSpdxElement);
        }
      }
      const directIds = new Set<string>();
      for (const rel of relationships) {
        if (rel.relationshipType === 'DEPENDS_ON' && roots.has(rel.spdxElementId)) {
          directIds.add(rel.relatedSpdxElement);
        }
      }
      return packages
        .filter((pkg) => pkg.name)
        .map((pkg) => {
          const ref = (pkg.externalRefs ?? []).find(
            (r) => r.referenceType === 'purl',
          )?.referenceLocator;
          const spdxId = (pkg as { SPDXID?: string }).SPDXID;
          return {
            ecosystem: ecosystemFromPurl(ref) ?? 'unknown',
            name: pkg.name ?? 'unknown',
            version: pkg.versionInfo ?? '',
            licenseSpdx:
              pkg.licenseConcluded && pkg.licenseConcluded !== 'NOASSERTION'
                ? pkg.licenseConcluded
                : undefined,
            direct: spdxId ? directIds.has(spdxId) : false,
          } satisfies SbomPackage;
        });
    },

    async listDependabotAlerts(fullName) {
      const { owner, repo } = splitRepo(fullName);
      const alerts = await octokit.paginate(octokit.rest.dependabot.listAlertsForRepo, {
        owner,
        repo,
        state: 'open',
        per_page: 100,
      });
      return alerts.map((a) => ({
        externalId:
          a.security_advisory?.cve_id ?? a.security_advisory?.ghsa_id ?? `GHSA-${a.number}`,
        severity: DEPABOT_SEVERITY[a.security_advisory?.severity ?? 'medium'] ?? 'medium',
        packageName: a.dependency?.package?.name ?? 'unknown',
        ecosystem: a.dependency?.package?.ecosystem ?? 'unknown',
        affectedRange: a.security_vulnerability?.vulnerable_version_range ?? undefined,
        fixedVersion: a.security_vulnerability?.first_patched_version?.identifier ?? undefined,
        url: a.html_url,
        title: a.security_advisory?.summary ?? 'Dependabot alert',
      }));
    },
  };
}

function permissionLabel(p?: {
  admin?: boolean;
  maintain?: boolean;
  push?: boolean;
  pull?: boolean;
}): string {
  if (!p) return 'read';
  if (p.admin) return 'admin';
  if (p.maintain) return 'maintain';
  if (p.push) return 'write';
  return 'read';
}

function ecosystemFromPurl(purl?: string): string | undefined {
  // purl form: pkg:npm/name@version → "npm"
  const m = purl?.match(/^pkg:([^/]+)\//);
  return m?.[1];
}

/** Verify an incoming GitHub webhook signature (X-Hub-Signature-256). */
export async function verifyWebhookSignature(
  payload: string,
  signatureHeader: string | null,
  secret: string,
): Promise<boolean> {
  if (!signatureHeader?.startsWith('sha256=')) return false;
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const mac = await crypto.subtle.sign('HMAC', key, enc.encode(payload));
  const expected = 'sha256=' + toHex(new Uint8Array(mac));
  return timingSafeEqual(expected, signatureHeader);
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
