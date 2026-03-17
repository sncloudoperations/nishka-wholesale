const { execSync } = require('child_process');
require('dotenv').config();

try {
  const url = process.env.DATABASE_URL;
  const output = execSync(`npx prisma migrate diff --from-url "${url}" --to-schema-datamodel prisma/schema.prisma --script`, { stdio: 'pipe', env: { ...process.env } });
  
  console.log(output.toString());
} catch (e) {
  console.error("FAILED:");
  console.error(e.stdout.toString());
  console.error(e.stderr.toString());
}
