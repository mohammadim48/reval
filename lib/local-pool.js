// PGlite has one connection. Lease it exclusively until Kysely releases
// the whole transaction, not just an individual SQL statement.
export async function localPool(dir) {
  const { PGlite } = await import("@electric-sql/pglite");
  const client = await PGlite.create(dir);
  let tail = Promise.resolve();
  return {
    async connect() {
      const previous = tail;
      let release;
      tail = new Promise((done) => {
        release = done;
      });
      await previous;
      return {
        release,
        async query(text, params) {
          const result = await client.query(text, [...(params || [])]);
          return {
            ...result,
            command: text.trim().split(/\s/)[0].toUpperCase(),
            rowCount: result.affectedRows ?? result.rows.length,
          };
        },
      };
    },
    async end() {
      await tail;
      await client.close();
    },
  };
}
