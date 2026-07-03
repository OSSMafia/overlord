import 'server-only';
import { asc, eq } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import type { Contractor, ContractorContact, Engagement, ExternalPerson } from '@overlord/db';

export interface EngagementWithProject extends Engagement {
  projectName: string | null;
}

export interface ContractorDetail {
  contractor: Contractor;
  staff: ExternalPerson[];
  engagements: EngagementWithProject[];
  contacts: ContractorContact[];
  projectOptions: { id: string; name: string }[];
}

export async function getContractorDetail(id: string): Promise<ContractorDetail | null> {
  const db = getDb();
  const [contractor] = await db
    .select()
    .from(schema.contractors)
    .where(eq(schema.contractors.id, id))
    .limit(1);
  if (!contractor) return null;

  const staff = await db
    .select()
    .from(schema.externalPeople)
    .where(eq(schema.externalPeople.contractorId, id))
    .orderBy(asc(schema.externalPeople.name));

  const engagementRows = await db
    .select({
      engagement: schema.engagements,
      projectName: schema.projects.name,
    })
    .from(schema.engagements)
    .leftJoin(schema.projects, eq(schema.projects.id, schema.engagements.projectId))
    .where(eq(schema.engagements.contractorId, id));
  const engagements: EngagementWithProject[] = engagementRows.map((r) => ({
    ...r.engagement,
    projectName: r.projectName,
  }));

  const contacts = await db
    .select()
    .from(schema.contractorContacts)
    .where(eq(schema.contractorContacts.contractorId, id))
    .orderBy(asc(schema.contractorContacts.name));

  const projectOptions = await db
    .select({ id: schema.projects.id, name: schema.projects.name })
    .from(schema.projects)
    .orderBy(asc(schema.projects.name));

  return { contractor, staff, engagements, contacts, projectOptions };
}
