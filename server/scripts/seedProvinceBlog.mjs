import { reviewedGuide } from "../content/reviewedOperatorGuides.mjs";
/**
 * Seed province-specific blog posts for BC, AB, SK, MB
 * Run: node server/scripts/seedProvinceBlog.mjs
 */
import mysql from "mysql2/promise";
import { eocpArticleCorrections } from "../content/eocpArticleCorrections.mjs";
import dotenv from "dotenv";
dotenv.config();

const conn = await mysql.createConnection(process.env.DATABASE_URL);

const posts = [
  // ─── BRITISH COLUMBIA ───────────────────────────────────────────────────────
  {
    ...eocpArticleCorrections.find(post => post.slug === "bc-water-operator-certification-guide"),
    author: "Echelon Institute",
    tags: "British Columbia,EOCP,BC water operator,BCWWA,water certification",
    published: 1,
    publishedAt: new Date("2026-05-20"),
  },
  {
    ...eocpArticleCorrections.find(post => post.slug === "eocp-exam-study-tips-bc"),
    author: "Echelon Institute",
    tags: "British Columbia,EOCP exam,study tips,BC water operator,exam prep",
    published: 1,
    publishedAt: new Date("2026-05-28"),
  },

  // ─── ALBERTA ────────────────────────────────────────────────────────────────
  {
    ...reviewedGuide("alberta-water-operator-certification-guide"),
    author: "Echelon Institute",
    tags: "Alberta,AWWOA,water operator certification,Alberta Environment,Level 1",
    published: 1,
    publishedAt: new Date("2026-06-02"),
  },
  {
    ...reviewedGuide("awwoa-level-1-exam-prep-alberta"),
    author: "Echelon Institute",
    tags: "Alberta,AWWOA Level 1,exam prep,water operator,study guide",
    published: 1,
    publishedAt: new Date("2026-06-05"),
  },

  // ─── SASKATCHEWAN ────────────────────────────────────────────────────────────
  {
    ...reviewedGuide("saskatchewan-water-operator-certification-guide"),
    author: "Echelon Institute",
    tags: "Saskatchewan,OCB,water operator certification,Saskatchewan Polytechnic,exam prep",
    published: 1,
    publishedAt: new Date("2026-06-07"),
  },

  // ─── MANITOBA ────────────────────────────────────────────────────────────────
  {
    ...reviewedGuide("manitoba-water-operator-certification-guide"),
    author: "Echelon Institute",
    tags: "Manitoba,ABC exam,water operator certification,MWWA,Red River College",
    published: 1,
    publishedAt: new Date("2026-06-09"),
  },

  // ─── CANADA-WIDE ─────────────────────────────────────────────────────────────
  {
    ...eocpArticleCorrections.find(post => post.slug === "canadian-water-operator-certification-by-province"),
    author: "Echelon Institute",
    tags: "Canada,water operator certification,Ontario,BC,Alberta,Saskatchewan,Manitoba,comparison",
    published: 1,
    publishedAt: new Date("2026-06-11"),
  },
];

// Insert all posts
let inserted = 0;
for (const post of posts) {
  await conn.execute(
    `INSERT IGNORE INTO blog_posts
      (slug, title, excerpt, content, author, tags, metaTitle, metaDescription, readingTimeMinutes, published, publishedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      post.slug,
      post.title,
      post.excerpt,
      post.content,
      post.author,
      post.tags,
      post.metaTitle,
      post.metaDescription,
      post.readingTimeMinutes,
      post.published,
      post.publishedAt,
    ]
  );
  inserted++;
  console.log(`✓ ${post.slug}`);
}

console.log(`\nDone — ${inserted} province-specific posts seeded.`);
await conn.end();
