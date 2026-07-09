import { drizzle } from "drizzle-orm/libsql";
import { createClient } from "libsql";
import * as schema from "./schema";

if (!process.env.DATABASE_URL && !process.env.LIBSQL_URL) {
  throw new Error(
    "DATABASE_URL or LIBSQL_URL must be set.",
  );
}

const dbUrl = process.env.DATABASE_URL || process.env.LIBSQL_URL;
const authToken = process.env.LIBSQL_AUTH_TOKEN;

const client = authToken
  ? createClient({ url: dbUrl, authToken })
  : createClient({ url: dbUrl });

export const db = drizzle(client, { schema });

export * from "./schema";
