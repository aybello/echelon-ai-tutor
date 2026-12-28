import { useJournalFilters } from "@/hooks/useJournalFilters";
import { Link, useSearch } from "wouter";
import { ArrowRight, ArrowUpRight, BriefcaseBusiness, Calculator, Clock3, GraduationCap, Search } from "lucide-react";
import USPageLayout from "@/components/USPageLayout";
import BlogClarifier from "@/components/BlogClarifier";
import { usePageMeta } from "@/hooks/usePageMeta";
import { articleTags } from "@/lib/blogNavigation";
import { usJournal } from "@shared/operatorJournal";
import { regionalDiscoverySearch, US_DOCUMENTS } from "@shared/sitePolicy";
import "./Blog.css";

const topics = ["All", ...new Set(usJournal.map(post => articleTags(post.tags)[0]))];
const articles = usJournal.map(post => ({
  post,
  topic: articleTags(post.tags)[0],
  search: [post.title, post.excerpt, post.tags].join(" ").toLowerCase(),
}));

export default function USBlog() {
  usePageMeta({ ...US_DOCUMENTS.blog, path: "/us/blog", usOnly: true, locale: "en" });
  const context = regionalDiscoverySearch("/us/blog", useSearch());
  const { category: topic, setCategory: setTopic, query, setQuery } = useJournalFilters(topics);
  const terms = query.trim().toLowerCase().split(/\s+/);
  const results = articles.filter(item => (topic === "All" || item.topic === topic)
    && terms.every(term => item.search.includes(term)));

  return <USPageLayout>
    <main lang="en-US" className="public-redesign public-redesign-blog">
      <div className="journal-hero" data-searching={!!query.trim()}>
        <div className="journal-shell">
          <div>
            <span className="journal-kicker">Echelon Institute Blog · United States</span>
            <h1>The US operator <em>journal.</em></h1>
            <p>Find your state exam, work through water math and get ready for your first shift at a utility.</p>
            <label className="journal-search">
              <span className="sr-only">Search US articles</span>
              <Search size={19} aria-hidden />
              <input type="search" value={query} onChange={event => setQuery(event.target.value)}
                placeholder="Search by state, exam or topic" />
            </label>
          </div>
          <BlogClarifier />
        </div>
      </div>
      <div className="journal-shell journal-list">
        <div className="journal-controls">
          <div role="group" aria-label="Filter US articles">
            {topics.map(item => <button key={item} type="button" onClick={() => setTopic(item)}
              aria-pressed={topic === item}>{item}</button>)}
          </div>
          <span role="status">{results.length} {results.length === 1 ? "article" : "articles"}</span>
        </div>
        {results.length === 0 ? <div className="text-center py-12">
          <h2 className="text-xl font-bold">No matching articles</h2>
          <p>Try another topic or <Link className="underline" href={`/us/states${context}`}>find your state’s exam page</Link>.</p>
          <button type="button" className="journal-clear" onClick={() => { setQuery(""); setTopic("All"); }}>Clear filters</button>
        </div> : <div className="journal-grid">
          {results.map(({ post, topic }) => {
            const Icon = topic === "Careers" ? BriefcaseBusiness : topic === "Operator math" ? Calculator : GraduationCap;
            return <Link key={post.slug} href={`/us/blog/${post.slug}${context}`} className="journal-story">
              <div className="journal-label"><Icon size={17} aria-hidden />{topic}<ArrowUpRight size={19} aria-hidden /></div>
              <h2>{post.title}</h2>
              <p>{post.excerpt}</p>
              <div className="journal-byline">
                <time dateTime={post.publishedAt}>{new Date(post.publishedAt).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" })}</time>
                <span><Clock3 size={14} aria-hidden />{post.readingTimeMinutes} min read</span>
              </div>
            </Link>;
          })}
        </div>}
        <section className="journal-next journal-resources">
          <div><h2>Plan your next step</h2><p>Explore operator training and job opportunities in your state.</p></div>
          <ul>
            <li><Link href={`/us/courses${context}`}>US courses <ArrowRight size={17} aria-hidden /></Link></li>
            <li><Link href={`/us/jobs${context}`}>US jobs <ArrowRight size={17} aria-hidden /></Link></li>
          </ul>
        </section>
      </div>
    </main>
  </USPageLayout>;
}
