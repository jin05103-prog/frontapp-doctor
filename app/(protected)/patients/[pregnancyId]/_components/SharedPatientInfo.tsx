"use client";
import { useEffect, useState } from "react";
import { getSharedContextApi } from "@/api/doctor/doctor-sharing.api";
import { Badge, Button, Card } from "@/components/doctor/DoctorUI";
import type { DoctorSharedContext } from "@/types/doctor/doctor-sharing.type";
import { doctorDate } from "@/lib/doctor";

const conditions: Record<string, string> = {
  VERY_GOOD: "매우 좋음",
  GOOD: "좋음",
  NORMAL: "보통",
  BAD: "나쁨",
  VERY_BAD: "매우 나쁨",
};
const symptoms: Record<string, string> = {
  MORNING_SICKNESS: "입덧",
  HEADACHE: "두통",
  ABDOMINAL_PAIN: "복통",
  BACK_PAIN: "허리 통증",
  EDEMA: "부종",
  FATIGUE: "피로감",
  DIZZINESS: "어지러움",
  HEARTBURN: "속쓰림",
  FETAL_MOVEMENT_CHANGE: "태동 변화",
  SLEEP_PROBLEM: "수면 문제",
  ETC: "기타",
};

export function usePatientContext(id: string) {
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const key = `${id}:${page}:${revision}`;
  const [result, setResult] = useState<{
    key: string;
    data?: DoctorSharedContext;
    error?: string;
  }>();
  useEffect(() => {
    const controller = new AbortController();
    getSharedContextApi(id, page, controller.signal)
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
                : "산모 정보를 불러오지 못했습니다.",
          });
      });
    return () => controller.abort();
  }, [id, page, key]);
  const current = result?.key === key ? result : undefined;
  return {
    data: current?.data,
    error: current?.error,
    loading: !current,
    page,
    setPage,
    refresh: () => setRevision((v) => v + 1),
  };
}
type Context = ReturnType<typeof usePatientContext>;
function ContextFeedback({ context }: { context: Context }) {
  if (context.loading)
    return (
      <p role="status" className="py-5 text-sm text-[#8297A2]">
        정보를 확인하고 있습니다.
      </p>
    );
  return (
    <p role="alert" className="py-5 text-sm text-red-700">
      {context.error}{" "}
      <button onClick={context.refresh} className="underline">
        다시 시도
      </button>
    </p>
  );
}
export function PatientSymptoms({ context }: { context: Context }) {
  const records = context.data?.symptoms;
  return (
    <Card
      title="산모 증상 기록"
      action={<Badge tone="neutral">{records?.total ?? "—"}건</Badge>}
    >
      <p className="mb-5 text-xs text-[#8297A2]">
        산모가 기록한 컨디션과 증상·메모를 확인합니다.
      </p>
      {context.loading || context.error ? (
        <ContextFeedback context={context} />
      ) : !records?.items.length ? (
        <p className="py-6 text-sm text-[#8297A2]">
          등록된 증상 기록이 없습니다.
        </p>
      ) : (
        <div className="grid gap-4 grid-cols-2">
          {records.items.map((record) => (
            <article key={record.id} className="rounded-xl bg-[#F5F9FA] p-5">
              <time className="text-xs text-[#8297A2]">
                {doctorDate(record.recorded_at)}
              </time>
              <h3 className="mt-3 text-sm font-semibold">
                {conditions[record.condition] ?? record.condition}
              </h3>
              <p className="mt-2 text-xs text-[#58727F]">
                {record.symptom_types
                  .map((type) => symptoms[type] ?? type)
                  .join(" · ") || "증상 항목 미입력"}
              </p>
              <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-[#6F8793]">
                {record.memo || "메모 미입력"}
              </p>
            </article>
          ))}
        </div>
      )}
      {records?.total != null && records.total > records.page_size && (
        <nav
          aria-label="증상 기록 페이지"
          className="mt-5 flex items-center justify-center gap-4"
        >
          <Button
            variant="secondary"
            disabled={context.page === 1}
            onClick={() => context.setPage((p) => p - 1)}
          >
            이전
          </Button>
          <span className="text-xs">
            {context.page} / {Math.ceil(records.total / records.page_size)}
          </span>
          <Button
            variant="secondary"
            disabled={context.page * records.page_size >= records.total}
            onClick={() => context.setPage((p) => p + 1)}
          >
            다음
          </Button>
        </nav>
      )}
    </Card>
  );
}
export function PatientContacts({
  patient,
  context,
}: {
  patient: { name: string; phone: string };
  context: Context;
}) {
  const guardians = context.data?.guardian_contacts.items ?? [];
  return (
    <Card title="연락처">
      <p className="mb-5 text-xs text-[#8297A2]">
        산모와 연결된 보호자의 연락처입니다.
      </p>
      <div className="grid gap-5 grid-cols-[minmax(180px,1fr)_2fr]">
        <div>
          <h3 className="mb-2 text-xs text-[#8297A2]">산모</h3>
          <div className="flex items-center gap-3 rounded-xl border border-[#BDE1DC] bg-[#EFF8F6] p-4">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#168B86] text-sm text-white">
              {patient.name[0]}
            </span>
            <div>
              <p className="text-sm font-semibold">
                {patient.name}{" "}
                <span className="ml-1 text-xs font-normal text-[#8297A2]">
                  본인
                </span>
              </p>
              {patient.phone ? (
                <a
                  href={`tel:${patient.phone}`}
                  className="mt-1 block text-sm text-[#168B86]"
                >
                  {patient.phone}
                </a>
              ) : (
                <p className="mt-1 text-xs text-[#8297A2]">연락처 미등록</p>
              )}
            </div>
          </div>
        </div>
        <div>
          <h3 className="mb-2 text-xs text-[#8297A2]">
            보호자 · {guardians.length}명
          </h3>
          {context.loading || context.error ? (
            <ContextFeedback context={context} />
          ) : guardians.length === 0 ? (
            <p className="py-4 text-sm text-[#8297A2]">
              연결된 보호자가 없습니다.
            </p>
          ) : (
            <ul className="grid gap-3 grid-cols-2">
              {guardians.map((guardian) => (
                <li key={guardian.id} className="rounded-xl bg-[#F5F8FA] p-4">
                  <p className="text-sm font-semibold">{guardian.name}</p>
                  {guardian.phone ? (
                    <a
                      href={`tel:${guardian.phone}`}
                      className="mt-1 block text-sm text-[#49616E]"
                    >
                      {guardian.phone}
                    </a>
                  ) : (
                    <p className="mt-1 text-xs text-[#8297A2]">연락처 미등록</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Card>
  );
}
