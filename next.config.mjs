export default {
  devIndicators: false,
  serverExternalPackages: [
    "better-auth",
    "kysely",
    "@electric-sql/pglite",
    "pg",
  ],
  outputFileTracingExcludes: { "/*": ["./.ravaal/**/*"] },
};
