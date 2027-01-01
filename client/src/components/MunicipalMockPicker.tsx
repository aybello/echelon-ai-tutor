import { Link } from "wouter";
import { navigate } from "wouter/use-browser-location";
import type { MunicipalProfile, GradeChoice } from "@shared/municipalMock";
import "./MunicipalMockPicker.css";

type Props = {
  profile: MunicipalProfile;
  path: string;
  grade?: GradeChoice;
  disabled: boolean;
  mode: "intro" | "active" | "results";
};

export default function MunicipalMockPicker({ profile, path, grade, disabled, mode }: Props) {
  const base = path + "?country=US&state=" + profile.code;
  const url = (value: string) => base + (value ? "&grade=" + encodeURIComponent(value) : "");
  const selected = profile.choices.find(form => form.grade === grade);
  if (profile.choiceRequired) {
    // No general form to fall back on, so every control names a real exam.
    const others = profile.choices.filter(form => form.grade !== grade);
    if (mode !== "intro") return <div className="mes-grade-switch">
      <strong>{profile.state} · {selected?.label}</strong>
      {!disabled && others.map(form => <Link key={form.grade} href={url(form.grade)}>{mode === "active" ? "Switch to" : "Open"} {form.label}</Link>)}
      {mode === "active" && <span>Your timer keeps running if you switch exams.</span>}
    </div>;
    return <div className="mes-grade-choice">
      <label htmlFor="mes-municipal-grade">Exam part</label>
      <select id="mes-municipal-grade" value={grade} disabled={disabled} onChange={event => navigate(url(event.currentTarget.value))}>
        {profile.choices.map(form => <option key={form.grade} value={form.grade}>{form.label}</option>)}
      </select>
      <p>{selected?.description} Each part keeps its own answers and timer.</p>
    </div>;
  }
  if (mode !== "intro") {
    const single = profile.choices.length === 1;
    const first = profile.choices[0];
    return <div className="mes-grade-switch">
      <strong>{profile.state} · {selected?.label ?? profile.standard}</strong>
      {!disabled && (single
        ? <Link href={grade ? base : url(first.grade)}>Switch to {grade ? profile.standard : first.label}</Link>
        : <select aria-label="Switch practice exam" value={grade ?? ""} onChange={event => navigate(url(event.currentTarget.value))}>
            <option value="">{profile.standard}</option>
            {profile.choices.map(item => <option key={item.grade} value={item.grade}>{item.label}</option>)}
          </select>)}
      {mode === "active" && <span>Your timer keeps running if you switch exams.</span>}
    </div>;
  }
  return <div className="mes-grade-choice">
    <label htmlFor="mes-municipal-grade">{profile.state} practice exam</label>
    <select id="mes-municipal-grade" value={grade ?? ""} disabled={disabled}
      onChange={event => navigate(url(event.currentTarget.value))}>
      <option value="">{profile.standard}</option>
      {profile.choices.map(item => <option key={item.grade} value={item.grade}>{item.label}</option>)}
    </select>
    <p>{selected?.description ?? profile.standardDescription ?? (profile.choices.length === 1 && profile.code !== "NM"
      ? "The full-length form uses a mix of municipal wastewater topics across these classes."
      : "Choose your exam grade for the corresponding format, or use general practice to review a mix of topics.")}
      {" "}Each exam keeps its own answers and timer.</p>
  </div>;
}
