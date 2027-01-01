import { ArrowRight, ClipboardCheck, Gauge, ScanLine, Waves } from "lucide-react";
import type { WastewaterPath } from "@shared/wastewaterPaths";

// These worked cases sit beside the credential lesson. Practice stays in
// the edition's own signed book, where chapter numbers can vary.
const cases = {
  IN: [
    {
      title: "Read the camera in reverse",
      icon: ScanLine,
      question: "On a 620 ft sewer, the west camera pass covers 355 ft, but glare hides the pipe from 310 to 340 ft. A clear pass covers 295 ft from the east. Which part needs another look?",
      solution: "Measure from the west. The east pass reaches 620 − 295 = 325 ft. It clears up the image from 325 to 340 ft. Request a new view from 310 to 325 ft. That 15 ft gap leaves 620 − 15 = 605 unique feet to accept.",
      chapter: "inspection",
      practice: "camera inspections",
    },
    {
      title: "Document your responsibility",
      icon: ClipboardCheck,
      question: "You logged eight active service connections before lining. The final video confirms seven reopened. Your supervisor withheld acceptance. What belongs in your Indiana collection experience record?",
      solution: "Record how you matched the seven services and flagged the eighth by location. Credit the acceptance decision to the supervisor. Keep the work order open for verification. IWEA asks the supervisor to verify the applicant’s experience.",
      source: { label: "IWEA collection exam portal", url: "https://indianawea.org/collections-exams-portal-2/" },
      chapter: "rehabilitation",
      practice: "repair acceptance",
    },
  ],
  MI: [
    {
      title: "Reconcile a storm total",
      icon: Waves,
      question: "Over two storm hours, a village receives 74,000 gal and storage falls from 18,000 to 9,000 gal. The receiving city normally sees 55,000 gal in those hours. How much extra water reaches the city?",
      solution: "Storage released 18,000 − 9,000 = 9,000 gal. With one outlet and no other gains or losses, export is 74,000 + 9,000 = 83,000 gal. The city receives 83,000 − 55,000 = 28,000 extra gallons, including the stored water.",
      chapter: "wetweather",
      practice: "wet-weather flow",
    },
    {
      title: "Brief the utility board",
      icon: Gauge,
      question: "A township serves 8,400 people. Its sewer was designed for 12,000. A budget draft assumes C3 and lists a state collection exam in spring 2027. What needs checking?",
      solution: "The design population reaches the C2 planning band of 10,000–49,999. Ask EGLE to confirm the assigned class before budgeting for an exam. EGLE estimates the earliest initial classifications and exams in mid-to-late 2028.",
      source: { label: "Michigan EGLE rollout updates", url: "https://www.michigan.gov/egle/about/organization/water-resources/wastewater/operator-certification/municipal/collection-system-rtb-certs" },
      chapter: "local",
      practice: "Michigan classification",
    },
  ],
};

export default function CollectionStudyCases({ path, book, onPractice }: {
  path: WastewaterPath;
  book: { practice: readonly { id: string; area: string }[]; lessons: readonly { area: string }[] };
  onPractice: (area: string, source: HTMLButtonElement) => void;
}) {
  if (path.stream !== "collection" || (path.code !== "MI" && path.code !== "IN")) return null;
  return <section className="ww-field-cases" aria-label={path.state + " collection field cases"}>
    {cases[path.code].map(({ title, icon: Icon, question, solution, source, chapter, practice }) => {
      const prefix = `${path.key}.${chapter}.practice.`;
      const area = book.practice.find(q => q.id.startsWith(prefix))?.area;
      return <article key={chapter} aria-label={title}>
        <h3><Icon size={18} aria-hidden="true" />{title}</h3>
        <p>{question}</p>
        <details>
          <summary>Check your answer</summary>
          <p>{solution}</p>
          {source && <a href={source.url} target="_blank" rel="noopener noreferrer">{source.label} ↗</a>}
          {area && book.lessons.some(lesson => lesson.area === area) && <button type="button" data-field-case={chapter} onClick={event => onPractice(area, event.currentTarget)}>
            Practise {practice} <ArrowRight size={16} aria-hidden="true" />
          </button>}
        </details>
      </article>;
    })}
  </section>;
}
