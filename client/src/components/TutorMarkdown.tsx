import { Streamdown } from "streamdown";
import { AI_TUTOR_MARKDOWN_PLUGINS } from "@/components/AIChatBox";
import { normalizeTutorMath } from "@/lib/tutorMath";

export default function TutorMarkdown({ content }: { content: string }) {
  return <Streamdown plugins={AI_TUTOR_MARKDOWN_PLUGINS}>{normalizeTutorMath(content)}</Streamdown>;
}
