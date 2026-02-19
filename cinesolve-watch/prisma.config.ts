import { defineConfig } from 'prisma/config';
import path from 'node:path';

const databaseUrl =
  process.env.DATABASE_URL ?? `file:${path.join(process.cwd(), 'prisma', 'database', 'dev.db')}`;

export default defineConfig({
  schema: 'prisma/schema.prisma',
  datasource: {
    url: databaseUrl,
  },
});
