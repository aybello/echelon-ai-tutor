import { Link } from "wouter";
import { navigate } from "wouter/use-browser-location";
import type { municipalMock, MunicipalGrade } from "@shared/municipalMock";
import "./MunicipalMockPicker.css";

type Props = {
  profile: NonNullable<ReturnType<typeof municipalMock>>;
  path: string;
  grade?: MunicipalGrade;
  disabled: boolean;
  mode: "intro" | "active" | "results";
};

export default function MunicipalMockPicker({ profile, path, grade, disabled, mode }: Props) {
  const base = path + "?country=US&state=" + profile.code;
  const short = base + "&grade=" + profile.grade;
  if (mode !== "intro") {
    return <div className="mes-grade-switch">
      <strong>{profile.state} · {grade ? profile.label : profile.standard}</strong>
      {!disabled && <Link href={grade ? base : short}>Switch to {grade ? profile.standard : profile.label}</Link>}
      {mode === "active" && <span>Your timer keeps running if you switch exams.</span>}
    </div>;
  }
  return <div className="mes-grade-choice">
    <label htmlFor="mes-municipal-grade">{profile.state} practice exam</label>
    <select id="mes-municipal-grade" value={grade ?? ""} disabled={disabled}
      onChange={event => navigate(event.currentTarget.value ? short : base)}>
      <option value="">{profile.standard}</option>
      <option value={profile.grade}>{profile.label}</option>
    </select>
    <p>{grade ? profile.description : "The full-length form uses a mix of municipal wastewater topics across these classes."}
      {" "}Each exam keeps its own answers and timer.</p>
  </div>;
}
