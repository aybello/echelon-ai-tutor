/**
 * /quebec: the homepage in French, with the course finder opened on Québec.
 *
 * It is the same page as the homepage, not a copy, so every homepage change
 * reaches Quebec visitors too. The site language starts in French here (see
 * siteLanguage.tsx); the visitor can still switch to English.
 */
import Landing from "./Landing";

export default function QuebecLanding() {
  return <Landing quebec />;
}
