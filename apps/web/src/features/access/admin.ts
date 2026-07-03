import 'server-only';
import { asc } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';

export async function listAppUsers() {
  const db = getDb();
  return db
    .select({
      id: schema.appUsers.id,
      email: schema.appUsers.email,
      name: schema.appUsers.name,
      role: schema.appUsers.role,
      status: schema.appUsers.status,
      lastLoginAt: schema.appUsers.lastLoginAt,
    })
    .from(schema.appUsers)
    .orderBy(asc(schema.appUsers.email));
}

export async function listInternalPeopleFull() {
  const db = getDb();
  return db
    .select({
      id: schema.internalPeople.id,
      name: schema.internalPeople.name,
      email: schema.internalPeople.email,
      department: schema.internalPeople.department,
      title: schema.internalPeople.title,
      status: schema.internalPeople.status,
    })
    .from(schema.internalPeople)
    .orderBy(asc(schema.internalPeople.name));
}
