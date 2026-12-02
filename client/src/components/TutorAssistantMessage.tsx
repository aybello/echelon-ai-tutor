import { Streamdown } from "streamdown";
import { AI_TUTOR_MARKDOWN_PLUGINS } from "@/components/AIChatBox";
import { normalizeTutorMath } from "@/lib/tutorMath";
import "./TutorAssistantMessage.css";

/** Successful tutor content only; learner text and UI errors stay literal. */
export function TutorAssistantMessage({ content }: { content: string }) {
  return (
    <div className="tutor-assistant-message prose prose-sm max-w-none break-words [&_h1]:text-base [&_h2]:mt-3 [&_h2]:text-sm [&_h3]:text-xs [&_ol]:my-2 [&_ul]:my-2 [&_p]:my-2 [&_p:first-child]:mt-0 [&_p:last-child]:mb-0">
      <Streamdown plugins={AI_TUTOR_MARKDOWN_PLUGINS}>
        {normalizeTutorMath(content)}
      </Streamdown>
    </div>
  );
}
