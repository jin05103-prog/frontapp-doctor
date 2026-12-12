import type {
  DoctorWorkspaceState,
  DoctorPatient,
} from "@/types/doctor/doctor.type";

export function findDoctorPatient(
  state: DoctorWorkspaceState,
  id: string,
): DoctorPatient | undefined {
  return state.patients.find((patient) => patient.id === id);
}

// 날짜 전용 문자열과 KST 기준 ISO 문자열을 날짜 그대로 표시합니다. 브라우저 타임존으로 재변환하지 않습니다.
export function doctorDate(value: string) {
  return value ? value.slice(0, 10).replaceAll("-", ".") : "—";
}

export function todayKST(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}
export function weekLabel(patient: DoctorPatient) {
  if (patient.weeks === null || patient.days === null) return "주수 기록 없음";
  return `${patient.weeks}주 ${patient.days}일`;
}
export function pregnancyStatusLabel(patient: DoctorPatient) {
  return patient.status === "active"
    ? "임신 중"
    : patient.pregnancyStatus === "BIRTH"
      ? "출산 완료"
      : "임신 종료";
}

export function publicExamNotes(notes?: string | null, legacyResults?: string | null) {
  return [notes?.trim(), legacyResults?.trim()].filter(Boolean).join("\n\n");
}
