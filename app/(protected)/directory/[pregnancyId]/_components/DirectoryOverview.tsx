"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CalendarDays, Clock3, FileText } from "lucide-react";
import { getDirectoryOverviewApi } from "@/api/doctor/record-access.api";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
} from "@/components/doctor/DoctorUI";
import { doctorDate } from "@/lib/doctor";
import { appointmentDate } from "@/lib/doctor-appointment";
import {
  usePatientContext,
  PatientSymptoms,
  PatientContacts,
} from "@/app/(protected)/patients/[pregnancyId]/_components/SharedPatientInfo";
import type { DirectoryOverview as Overview } from "@/types/doctor/record-access.type";

export default function DirectoryOverview({
  pregnancyId,
}: {
  pregnancyId: string;
}) {
  const context = usePatientContext(pregnancyId);
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{
    key: string;
    data?: Overview;
    error?: string;
  }>();
  const key = `${pregnancyId}:${revision}`;
  useEffect(() => {
    const controller = new AbortController();
    getDirectoryOverviewApi(pregnancyId, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setResult({ key, data });
      })
      .catch((cause) => {
        if (!controller.signal.aborted)
          setResult({
            key,
            error:
              cause instanceof Error
                ? cause.message
                : " 임신 정보를 불러오지 못했습니다.",
          });
      });
    return () => controller.abort();
  }, [pregnancyId, key]);
  const current = result?.key === key ? result : undefined;
  if (!current)
    return (
      <p role="status" className="p-12 text-center text-sm text-[#8297A2]">
        임신 정보를 확인하고 있습니다.
      </p>
    );
  if (!current.data)
    return (
      <Card>
        <p role="alert">{current.error}</p>
        <Button onClick={() => setRevision((v) => v + 1)}>다시 시도</Button>
      </Card>
    );
  const {
    patient,
    latest_record: latest,
    next_appointment: next,
  } = current.data;
  const base = `/directory/${pregnancyId}`;
  const week =
    patient.weeks === null
      ? "주수 기록 없음"
      : `${patient.weeks}주 ${patient.days}일`;
  return (
    <>
      <PageHeader
        backHref="/directory"
        title={`${patient.mother_name} · 산모 상세`}
        description={`${week} · 태명 ${patient.baby_names.join(", ") || "미등록"} · 임신 ID ${pregnancyId}`}
        action={
          patient.managed && patient.pregnancy_status === "active" ? (
            <Link
              href={`/patients/${pregnancyId}/records/new`}
              className="rounded-xl bg-[#168B86] px-5 py-3 text-sm font-semibold text-white"
            >
              검진 입력
            </Link>
          ) : (
            <Badge tone="neutral">열람 전용</Badge>
          )
        }
      />
      <nav
        aria-label="산모 조회 상세 메뉴"
        className="mb-7 flex gap-7 border-b border-[#DDE7EC] text-sm"
      >
        <span
          aria-current="page"
          className="border-b-2 border-[#168B86] pb-4 font-medium text-[#168B86]"
        >
          개요
        </span>
        <Link href={`${base}/records`} className="pb-4 text-[#6F8793]">
          기록 조회
        </Link>
      </nav>
      <div className="mb-6 grid gap-5 grid-cols-3">
        {[
          {
            label:
              patient.pregnancy_status === "ended"
                ? "종료일 기준 주수"
                : "현재 임신 주수",
            value: week,
            icon: Clock3,
          },
          {
            label: "출산 예정일",
            value: patient.due_date ? doctorDate(patient.due_date) : "미등록",
            icon: CalendarDays,
          },
          {
            label: "최근 검진",
            value: latest ? doctorDate(latest.visited_at) : "기록 없음",
            icon: FileText,
          },
        ].map(({ label, value, icon: Icon }) => (
          <section
            key={label}
            className="flex items-center gap-4 rounded-2xl border border-[#E0E8EC] bg-white p-6"
          >
            <span className="rounded-xl bg-[#F0F6F6] p-3 text-[#80A8AA]">
              <Icon size={20} />
            </span>
            <div>
              <p className="text-xs text-[#879BA6]">{label}</p>
              <p className="mt-2 text-xl font-semibold text-[#35525F]">
                {value}
              </p>
            </div>
          </section>
        ))}
      </div>
      <div className="grid items-start gap-6 grid-cols-[minmax(0,1.7fr)_minmax(280px,1fr)]">
        <div className="space-y-6">
          <PatientSymptoms context={context} />
          <Card
            title="최근 검진 기록"
            action={
              <Link href={`${base}/records`} className="text-sm text-[#168B86]">
                전체 기록 보기
              </Link>
            }
          >
            {latest ? (
              <>
                <p className="text-xs text-[#879BA6]">
                  {doctorDate(latest.visited_at)}
                </p>
                <h2 className="mt-3 font-semibold">{latest.title}</h2>
                <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-[#6F8793]">
                  {latest.notes || "검진 내용 미입력"}
                </p>
                <dl className="mt-5 flex gap-8 border-t border-[#E7EDF1] pt-5 text-sm">
                  <div>
                    <dt className="text-xs text-[#879BA6]">혈압</dt>
                    <dd className="mt-2">
                      {latest.feature_values.systolic_bp_mmhg ?? "—"}/
                      {latest.feature_values.diastolic_bp_mmhg ?? "—"} mmHg
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#879BA6]">체중</dt>
                    <dd className="mt-2">
                      {latest.feature_values.maternal_weight_kg ?? "—"} kg
                    </dd>
                  </div>
                </dl>
              </>
            ) : (
              <EmptyState title="저장된 검진 기록이 없습니다" />
            )}
          </Card>
          <PatientContacts
            context={context}
            patient={{ name: patient.mother_name, phone: patient.mother_phone }}
          />
        </div>
        <div className="space-y-6">
          <Card title="다음 방문 일정">
            {next ? (
              <>
                <p className="text-lg font-semibold">
                  {appointmentDate(next.scheduled_at)}
                </p>
                <p className="mt-3 text-sm text-[#6F8793]">{next.title}</p>
              </>
            ) : (
              <p className="py-4 text-sm text-[#8297A2]">
                등록된 방문 일정이 없습니다.
              </p>
            )}
          </Card>
          <Card title="위험도 변화 이력">
            <p className="text-sm leading-7 text-[#6F8793]">
              검진별 측정값과 모델 결과를 기록 조회에서 확인합니다.
            </p>
            <p className="mt-3 text-xs text-[#8297A2]">
              검진에 저장된 연구용 모델 결과를 확인할 수 있습니다.
            </p>
            <Link
              href={`${base}/records`}
              className="mt-5 inline-block text-sm text-[#168B86]"
            >
              검진 기록 확인
            </Link>
          </Card>
          <Card title="연결 및 관리 상태">
            <p className="text-sm text-[#6F8793]">
              {patient.managed
                ? "담당 산모로 연결되어 있습니다."
                : "담당 연결 없이 임신 정보를 열람 중입니다."}
            </p>
            <div className="mt-4">
              <Badge
                tone={
                  patient.pregnancy_status === "active" ? "teal" : "neutral"
                }
              >
                {patient.pregnancy_status === "active"
                  ? "임신 중"
                  : "임신 종료"}
              </Badge>
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
