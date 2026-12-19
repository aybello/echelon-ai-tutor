/**
 * Run with node --import tsx server/scripts/seedUsWastewaterBlog.ts for a local inventory.
 * Only after editorial and release approval, target the verified project database
 * and repeat with --publish. The three new slugs must all be available.
 */
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { Connection } from "mysql2/promise";
import { usWastewaterArticles } from "../content/usWastewaterBlog";

export async function insertArticles(connection: Pick<Connection, "beginTransaction" | "execute" | "commit" | "rollback">) {
  await connection.beginTransaction();
  try {
    for (const article of usWastewaterArticles) {
      // A slug collision (including a draft) aborts the batch and preserves the original.
      await connection.execute(
        `INSERT INTO blog_posts
          (slug, title, excerpt, content, author, tags, metaTitle, metaDescription, readingTimeMinutes, published, publishedAt)
          VALUES (?, ?, ?, ?, 'Echelon Institute', ?, ?, ?, ?, 1, NOW())`,
        [article.slug, article.title, article.excerpt, article.content, article.tags,
          article.metaTitle, article.metaDescription, article.readingTimeMinutes]
      );
    }
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  }
}

async function main(args: string[]) {
  if (!args.length) {
    console.table(usWastewaterArticles.map(({ title, slug, readingTimeMinutes }) => ({ title, slug, readingTimeMinutes })));
    console.log("Preview only. No database access.");
    return;
  }
  if (args.length !== 1 || args[0] !== "--publish" || !process.env.DATABASE_URL) {
    throw new Error("Publishing requires --publish and a verified DATABASE_URL.");
  }
  const { createConnection } = await import("mysql2/promise");
  const db = await createConnection(process.env.DATABASE_URL);
  try {
    await insertArticles(db);
    console.log(`Published ${usWastewaterArticles.length} articles.`);
  } finally {
    await db.end();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main(process.argv.slice(2)).catch(() => {
    // MySQL errors may contain content or connection details.
    console.error("Blog import failed. Check authorization, destination and existing slugs before retrying.");
    process.exitCode = 1;
  });
}
