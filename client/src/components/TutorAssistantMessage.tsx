import { useEffect, useState, type ComponentType } from "react";
import "./TutorAssistantMessage.css";

type Markdown = ComponentType<{ content: string }>;
let markdown: Markdown | undefined;
let pending: Promise<void> | undefined;

/**
 * Markdown and math formatting is close to a megabyte and is needed only once a
 * tutor reply is on screen. Opening the tutor starts the download, so it is
 * normally ready before the first answer arrives.
 */
export function preloadTutorMarkdown(): Promise<void> {
  return pending ??= import("./TutorMarkdown")
    .then(module => { markdown = module.default; })
    // The answer stays readable as plain text. The next message tries again.
    .catch(() => { pending = undefined; });
}

/** Successful tutor content only; learner text and UI errors stay literal. */
export function TutorAssistantMessage({ content }: { content: string }) {
  const [, setReady] = useState(Boolean(markdown));
  useEffect(() => {
    if (markdown) return;
    let mounted = true;
    void preloadTutorMarkdown().then(() => { if (mounted && markdown) setReady(true); });
    return () => { mounted = false; };
  }, []);
  const Content = markdown;
  return (
    <div className="tutor-assistant-message prose prose-sm max-w-none break-words [&_h1]:text-base [&_h2]:mt-3 [&_h2]:text-sm [&_h3]:text-xs [&_ol]:my-2 [&_ul]:my-2 [&_p]:my-2 [&_p:first-child]:mt-0 [&_p:last-child]:mb-0">
      {Content ? <Content content={content} /> : <span style={{ whiteSpace: "pre-wrap" }}>{content}</span>}
    </div>
  );
}
