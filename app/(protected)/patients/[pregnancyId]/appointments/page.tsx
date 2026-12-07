import { Suspense } from "react";
import type { DoctorPatientPageProps } from "@/types/doctor/doctor.type";
import PatientAppointments from "./_components/PatientAppointments";
export const instant = false;
type AppointmentPageProps = DoctorPatientPageProps & {
  searchParams: Promise<{ new?: string | string[] }>;
};

export default function Page(props: AppointmentPageProps) {
  return (
    <Suspense
      fallback={
        <p className="p-8 text-sm text-slate-400">
          산모 정보를 확인하고 있습니다.
        </p>
      }
    >
      <Content {...props} />
    </Suspense>
  );
}
async function Content({ params, searchParams }: AppointmentPageProps) {
  const [{ pregnancyId }, query] = await Promise.all([params, searchParams]);
  const startWithCreate = query.new === "1";
  return (
    <PatientAppointments
      key={`${pregnancyId}:${startWithCreate}`}
      pregnancyId={pregnancyId}
      startWithCreate={startWithCreate}
    />
  );
}
