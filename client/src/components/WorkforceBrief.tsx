import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { PROVINCES } from "@/lib/careerDataProvinces";
import {
  reviewWindow,
  upgradeReviews,
  workforceReview,
} from "@/lib/workforceReview";

type Props = {
  orgId: number;
  orgName: string;
  region: string;
  operators: Array<{
    id: number;
    name: string | null;
    email: string;
    memberStatus: string;
    totalAttempts: number;
    mockExamsCompleted: number;
    readinessScore: number;
    weakestTopic: string | null;
  }>;
  risks: Array<{
    memberId: number;
    daysUntilExam: number;
    courseLabel: string;
  }>;
};
const labels = [
  "Exam approaching",
  "Waiting to start",
  "Coaching suggested",
  "First mock due",
  "Review progress",
];

export function WorkforceBrief({
  orgId,
  orgName,
  region,
  operators,
  risks,
}: Props) {
  const { priorities, counts } = workforceReview(operators, risks);
  const [province, setProvince] = useState(region === "ontario" ? "on" : "");
  const [months, setMonths] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState("");
  const credentials = trpc.certificates.list.useQuery(
    { orgId },
    { retry: false, enabled: Boolean(province) }
  );
  const reviews = upgradeReviews(
    credentials.data ?? [],
    new Set(priorities.map(p => p.operator.id)),
    province
  );
  const near = reviews.filter(
    r =>
      /^\d{1,3}$/.test(months[r.key] ?? "") &&
      Number(months[r.key]) >= r.months - 6
  ).length;
  async function download() {
    setProblem("");
    try {
      const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
      const doc = await PDFDocument.create();
      const page = doc.addPage([612, 792]);
      const bold = await doc.embedFont(StandardFonts.HelveticaBold);
      const regular = await doc.embedFont(StandardFonts.Helvetica);
      const navy = rgb(0.05, 0.15, 0.25),
        teal = rgb(0.02, 0.42, 0.42),
        white = rgb(1, 1, 1);
      const text = (
        copy: string,
        x: number,
        y: number,
        size: number,
        font = regular,
        color = navy
      ) => {
        const safe = copy
          .normalize("NFC")
          .replace(/[^\x20-\x7E\u00A0-\u00FF]/g, " ");
        page.drawText(safe, {
          x,
          y,
          font,
          size: Math.min(
            size,
            (510 * size) / Math.max(font.widthOfTextAtSize(safe, size), 1)
          ),
          color,
        });
      };
      page.drawRectangle({
        x: 0,
        y: 600,
        width: 612,
        height: 192,
        color: navy,
      });
      text("ECHELON INSTITUTE   /   TEAMS", 44, 740, 11, bold, white);
      text("Workforce training brief", 44, 686, 29, bold, white);
      text(orgName, 44, 651, 16, bold, white);
      text(
        new Date().toISOString().slice(0, 10) +
          "   /   " +
          priorities.length +
          " assigned operators",
        44,
        626,
        11,
        regular,
        white
      );
      text("Coaching priorities", 44, 553, 19, bold);
      text(
        "Each assigned operator appears in one group, in order of urgency.",
        44,
        529,
        11
      );
      labels.forEach((label, index) => {
        const y = 478 - index * 57;
        text(label, 44, y, 12, bold);
        page.drawRectangle({
          x: 230,
          y,
          width: 255,
          height: 10,
          color: rgb(0.9, 0.94, 0.96),
        });
        if (counts[index])
          page.drawRectangle({
            x: 230,
            y,
            width: (255 * counts[index]) / priorities.length,
            height: 10,
            color: teal,
          });
        text(String(counts[index]), 512, y, 14, bold);
      });
      text("Next actions", 44, 194, 16, bold);
      text(
        "Schedule check-ins for upcoming exams, then confirm access for new starters.",
        44,
        169,
        11
      );
      text(
        "Reserve a full mock session and review weak topics with each operator.",
        44,
        149,
        11
      );
      if (reviews.length && reviews.some(r => months[r.key]))
        text(
          near +
            " credential reviews within six months of the experience milestone or beyond.",
          44,
          125,
          11,
          bold,
          teal
        );
      text(
        "Study activity supports coaching. Only the certifying authority determines eligibility.",
        44,
        66,
        10
      );
      text(
        "Aggregate report    /    No operator names or email addresses included",
        44,
        48,
        10
      );
      const url = URL.createObjectURL(
        new Blob([new Uint8Array(await doc.save())], {
          type: "application/pdf",
        })
      );
      const a = document.createElement("a");
      a.href = url;
      a.download = "Echelon-workforce-brief.pdf";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch {
      setProblem(
        "The PDF could not be prepared. Try again or use Save PDF for the full report."
      );
    }
  }
  return (
    <section className="mb-6 rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 shadow-sm">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <h2 className="text-xl font-bold text-slate-900">
          Workforce training brief
        </h2>
        <button
          className="team-print-hidden rounded-lg bg-slate-900 text-white px-4 py-3 text-sm font-semibold"
          onClick={download}
        >
          Download executive PDF
        </button>
      </div>
      <p className="mt-2 text-sm text-slate-600">
        One coaching priority per assigned operator. The executive PDF includes
        group totals only.
      </p>
      {problem && (
        <p role="alert" className="mt-2 text-sm text-red-800">
          {problem}
        </p>
      )}
      <dl className="grid grid-cols-2 md:grid-cols-5 gap-3 my-5">
        {labels.map((label, i) => (
          <div key={label} className="bg-slate-50 rounded-xl p-3">
            <dt className="text-sm text-slate-700">{label}</dt>
            <dd className="text-2xl font-bold text-teal-800">{counts[i]}</dd>
          </div>
        ))}
      </dl>
      <div className="team-print-hidden space-y-3">
        <details>
          <summary className="cursor-pointer text-sm font-semibold text-blue-800 py-2">
            Plan check-ins ({priorities.length})
          </summary>
          <ul className="max-h-80 overflow-y-auto divide-y divide-slate-100">
            {priorities.map(({ operator, action }) => (
              <li key={operator.id} className="sm:flex gap-4 py-3 text-sm">
                <strong className="block sm:w-1/3 break-all">
                  {operator.name || operator.email}
                </strong>
                {action}
              </li>
            ))}
          </ul>
        </details>
        <details>
          <summary className="cursor-pointer text-sm font-semibold text-blue-800 py-2">
            Plan certification upgrades
          </summary>
          <p className="text-sm text-slate-600 mt-2">
            Use current, roster-linked credentials and documented months in that
            stream. Issue dates cannot establish experience. Entries stay in
            this view only.
          </p>
          {region === "united-states" ? (
            <a className="block mt-3 font-semibold underline" href="/us/states">
              Check state-specific requirements
            </a>
          ) : (
            <>
              <label className="block text-sm font-medium mt-4">
                Certification province
                <select
                  className="block border rounded-lg p-2 mt-2"
                  value={province}
                  onChange={e => {
                    setProvince(e.target.value);
                    setMonths({});
                  }}
                >
                  <option value="">Choose province</option>
                  {PROVINCES.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
              {province &&
                (credentials.isError ? (
                  <button
                    className="py-3 underline"
                    onClick={() => void credentials.refetch()}
                  >
                    Retry loading certificates
                  </button>
                ) : credentials.isLoading ? (
                  <p role="status">Checking credentials…</p>
                ) : reviews.length === 0 ? (
                  <p className="text-sm my-3">
                    No current, linked certificates with a mapped next level.
                    Check the register under Operators and access.
                  </p>
                ) : (
                  <ul className="divide-y">
                    {reviews.map(r => (
                      <li
                        key={r.key}
                        className="grid sm:grid-cols-2 gap-3 py-4 text-sm"
                      >
                        <div>
                          <strong>{r.cert.operatorName}</strong>
                          <p>
                            {r.cert.certificateLabel} → {r.next.label} ·{" "}
                            {r.track}
                          </p>
                          <p>Base experience · {r.months} months</p>
                          <a
                            className="inline-block mt-2 text-blue-800 underline"
                            href={r.href}
                          >
                            Check duties, training and substitutions
                          </a>
                        </div>
                        <div>
                          <label>
                            Qualifying months in this stream
                            <input
                              type="number"
                              min="0"
                              max="999"
                              step="1"
                              value={months[r.key] ?? ""}
                              onChange={e =>
                                setMonths({
                                  ...months,
                                  [r.key]: e.target.value,
                                })
                              }
                              className="block border rounded-lg p-2 mt-2 w-28"
                            />
                          </label>
                          <p
                            className="mt-2 font-semibold text-teal-800"
                            aria-live="polite"
                          >
                            {reviewWindow(r.months, months[r.key] ?? "")}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                ))}
            </>
          )}
        </details>
      </div>
    </section>
  );
}
