import { repairPublishedArticle } from "../publishedArticleRepair";
import { z } from "zod";
import { publicProcedure, router } from "../_core/trpc";
import { publicDatabaseRead } from "../publicRead";
import { blogPosts } from "../../drizzle/schema";
import { eq, and, desc, ne } from "drizzle-orm";
import { rankRelatedPosts } from "../relatedPosts";
import { canadianJournalArticle, canadianJournalSummaries } from "../canadianJournal";

const language = z.enum(["en", "fr"]);
const summary = {
  id: blogPosts.id,
  slug: blogPosts.slug,
  title: blogPosts.title,
  excerpt: blogPosts.excerpt,
  author: blogPosts.author,
  tags: blogPosts.tags,
  readingTimeMinutes: blogPosts.readingTimeMinutes,
  publishedAt: blogPosts.publishedAt,
};

export const blogRouter = router({
  /** Language-aware clients receive the bilingual edition alongside the English archive. */
  listPosts: publicProcedure
    .input(z.object({ language }).optional())
    .query(({ input }) => publicDatabaseRead("Blog", async db => {
      const posts = await db.select(summary)
        .from(blogPosts)
        .where(eq(blogPosts.published, 1))
        .orderBy(desc(blogPosts.publishedAt));
      const archive = posts.map(post => ({ ...repairPublishedArticle(post), language: "en" as const }));
      if (!input) return archive;
      return [
        ...canadianJournalSummaries(input.language),
        ...archive.filter(post => !canadianJournalArticle(post.slug)),
      ].sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime());
    })),

  getPostBySlug: publicProcedure
    .input(z.object({ slug: z.string().min(1).max(200), language: language.optional() }))
    .query(({ input }) => {
      const article = canadianJournalArticle(input.slug, input.language);
      if (article) return article;
      return publicDatabaseRead("Blog", async db => {
        const [post] = await db
          .select()
          .from(blogPosts)
          .where(and(eq(blogPosts.slug, input.slug), eq(blogPosts.published, 1)))
          .limit(1);
        return post ? { ...repairPublishedArticle(post), language: "en" as const } : null;
      });
    }),

  getRelatedPosts: publicProcedure
    .input(z.object({ slug: z.string(), limit: z.number().min(1).max(6).default(3), language: language.optional() }))
    .query(({ input }) => {
      const article = canadianJournalArticle(input.slug, input.language);
      if (article) {
        const other = canadianJournalSummaries(input.language).filter(post => post.slug !== input.slug);
        return rankRelatedPosts(other, article.tags, input.limit);
      }
      return publicDatabaseRead("Blog", async db => {
        const [current] = await db
          .select({ tags: blogPosts.tags })
          .from(blogPosts)
          .where(and(eq(blogPosts.slug, input.slug), eq(blogPosts.published, 1)))
          .limit(1);
        const posts = await db.select(summary)
          .from(blogPosts)
          .where(and(eq(blogPosts.published, 1), ne(blogPosts.slug, input.slug)))
          .orderBy(desc(blogPosts.publishedAt))
          .limit(30);
        const archive = posts.map(post => ({ ...repairPublishedArticle(post), language: "en" as const }));
        const candidates = input.language
          ? [...canadianJournalSummaries(input.language), ...archive.filter(post => !canadianJournalArticle(post.slug))]
          : archive;
        return rankRelatedPosts(candidates, current?.tags ?? null, input.limit);
      });
    }),
});
