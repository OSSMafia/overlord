import 'server-only';
import { asc, eq } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';

export async function listProjects() {
  const db = getDb();
  return db
    .select({
      id: schema.projects.id,
      name: schema.projects.name,
      status: schema.projects.status,
      targetDate: schema.projects.targetDate,
    })
    .from(schema.projects)
    .orderBy(asc(schema.projects.name));
}

export interface ProjectLink {
  linkId: string;
  targetId: string;
  label: string;
}

export interface ProjectDetail {
  project: typeof schema.projects.$inferSelect;
  vendors: ProjectLink[];
  contractors: ProjectLink[];
  systems: ProjectLink[];
  repositories: ProjectLink[];
  options: {
    vendors: { id: string; name: string }[];
    contractors: { id: string; name: string }[];
    systems: { id: string; name: string }[];
    repositories: { id: string; name: string }[];
  };
}

export async function getProject(id: string): Promise<ProjectDetail | null> {
  const db = getDb();
  const [project] = await db
    .select()
    .from(schema.projects)
    .where(eq(schema.projects.id, id))
    .limit(1);
  if (!project) return null;

  const vendors = await db
    .select({
      linkId: schema.projectVendors.id,
      targetId: schema.vendors.id,
      label: schema.vendors.name,
    })
    .from(schema.projectVendors)
    .innerJoin(schema.vendors, eq(schema.vendors.id, schema.projectVendors.vendorId))
    .where(eq(schema.projectVendors.projectId, id));

  const contractors = await db
    .select({
      linkId: schema.projectContractors.id,
      targetId: schema.contractors.id,
      label: schema.contractors.orgName,
    })
    .from(schema.projectContractors)
    .innerJoin(
      schema.contractors,
      eq(schema.contractors.id, schema.projectContractors.contractorId),
    )
    .where(eq(schema.projectContractors.projectId, id));

  const systems = await db
    .select({
      linkId: schema.projectSystems.id,
      targetId: schema.systems.id,
      label: schema.systems.name,
    })
    .from(schema.projectSystems)
    .innerJoin(schema.systems, eq(schema.systems.id, schema.projectSystems.systemId))
    .where(eq(schema.projectSystems.projectId, id));

  const repositories = await db
    .select({
      linkId: schema.projectRepositories.id,
      targetId: schema.repositories.id,
      label: schema.repositories.fullName,
    })
    .from(schema.projectRepositories)
    .innerJoin(
      schema.repositories,
      eq(schema.repositories.id, schema.projectRepositories.repositoryId),
    )
    .where(eq(schema.projectRepositories.projectId, id));

  const [allVendors, allContractors, allSystems, allRepos] = await Promise.all([
    db.select({ id: schema.vendors.id, name: schema.vendors.name }).from(schema.vendors),
    db
      .select({ id: schema.contractors.id, name: schema.contractors.orgName })
      .from(schema.contractors),
    db.select({ id: schema.systems.id, name: schema.systems.name }).from(schema.systems),
    db
      .select({ id: schema.repositories.id, name: schema.repositories.fullName })
      .from(schema.repositories),
  ]);

  return {
    project,
    vendors,
    contractors,
    systems,
    repositories,
    options: {
      vendors: allVendors,
      contractors: allContractors,
      systems: allSystems,
      repositories: allRepos,
    },
  };
}
