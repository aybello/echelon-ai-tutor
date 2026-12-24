import { Link, useParams, useSearch } from "wouter";
import { ArrowLeft, ArrowRight } from "lucide-react";
import DOMPurify from "dompurify";
import USPageLayout from "@/components/USPageLayout";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useStructuredData } from "@/hooks/useStructuredData";
import { articleTags } from "@/lib/blogNavigation";
import { blogPosting } from "@shared/blogPosting";
import { usJournal, usJournalArticle } from "@shared/operatorJournal";
import { regionalDiscoverySearch } from "@shared/sitePolicy";
import "./Blog.css";

export default function USBlogPost() {
  const { slug = "" } = useParams<{ slug: string }>();
  const post = usJournalArticle(slug);
  const context = regionalDiscoverySearch("/us/blog", useSearch());
  const back = <Link className="inline-flex items-center gap-2 mb-6 font-semibold text-blue-800" href={`/us/blog${context}`}>
    <ArrowLeft size={17} aria-hidden />US operator journal
  </Link>;

  usePageMeta({
    title: post?.metaTitle ?? "Article not found",
    description: post?.metaDescription ?? "Find another article in the US operator journal.",
    keywords: post?.tags,
    path: post ? `/us/blog/${post.slug}` : "/us/blog",
    locale: "en", usOnly: true, noindex: !post,
  });
  useStructuredData(post ? [blogPosting(post, "US")] : []);

  if (!post) return <USPageLayout>
    <main className="us-main">{back}<h1>Article not found</h1><p>Check the address or browse the journal for another article.</p></main>
  </USPageLayout>;

  const [topic, location] = articleTags(post.tags);
  const others = usJournal.filter(item => item !== post);
  const next = others.find(item => articleTags(item.tags)[1] === location)
    ?? others.find(item => articleTags(item.tags)[0] === topic) ?? others[0];
  const content = DOMPurify.sanitize(post.content, { RETURN_DOM: true });
  // Keep discovery context on general links only. A link to a specific state
  // always targets that state, even when the reader arrived from another one.
  content.querySelectorAll('a[href="/us/jobs"], a[href="/us/states"]').forEach(link =>
    link.setAttribute("href", link.getAttribute("href") + context));

  return <USPageLayout>
    <main lang="en-US" className="public-redesign public-redesign-blog-post">
      <div className="journal-heading">
        <div className="journal-column">
          {back}
          <span className="journal-kicker">{topic}</span>
          <h1 className="mt-3 mb-4 leading-tight">{post.title}</h1>
          <p className="text-lg leading-relaxed text-slate-700 mb-6">{post.excerpt}</p>
          <div className="journal-byline">
            <strong>{post.author}</strong>
            <time dateTime={post.publishedAt}>{new Date(post.publishedAt).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" })}</time>
            <span>{post.readingTimeMinutes} min read</span>
          </div>
        </div>
      </div>
      <div className="journal-column">
        <article className="journal-reading" dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(content.innerHTML) }} />
        {next && <section className="journal-next">
          <div><h2>Read next</h2><p>{next.title}</p></div>
          <Link href={`/us/blog/${next.slug}${context}`} aria-label={`Read ${next.title}`}>Read article <ArrowRight size={17} aria-hidden /></Link>
        </section>}
      </div>
    </main>
  </USPageLayout>;
}
