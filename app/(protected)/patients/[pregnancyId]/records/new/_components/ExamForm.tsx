"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, Save } from "lucide-react";
import { useDoctor } from "@/components/doctor/DoctorProvider";
import {
  PatientNavigation,
  PatientUnavailable,
} from "@/components/doctor/PatientNavigation";
import {
  Button,
  Card,
  EmptyState,
  Field,
  inputClass,
  LinkButton,
} from "@/components/doctor/DoctorUI";
import { VisitDateField, VisitTimeField } from "@/components/doctor/VisitDateTimeFields";
import { findDoctorPatient, todayKST } from "@/lib/doctor";
import {
  createDoctorRecordApi,
  getFeatureSchemaApi,
} from "@/api/doctor/doctor-record.api";
import type {
  FeatureSchemaDTO,
  DoctorRecordCreateDTO,
} from "@/types/doctor/doctor-record.type";

export default function ExamForm({ pregnancyId }: { pregnancyId: string }) {
  const { state, notify } = useDoctor();
  const patient = findDoctorPatient(state, pregnancyId);
  const router = useRouter();
  const [schema, setSchema] = useState<FeatureSchemaDTO | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [includeAppointment, setIncludeAppointment] = useState(false);
  const lock = useRef(false);
  const lastSubmission = useRef<{ fingerprint: string; key: string } | null>(
    null,
  );
  useEffect(() => {
    const controller = new AbortController();
    getFeatureSchemaApi(controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) setSchema(value);
      })
      .catch((cause) => {
        if (!controller.signal.aborted)
          setError(
            cause instanceof Error
              ? cause.message
              : "입력 항목을 불러오지 못했습니다.",
          );
      });
    return () => controller.abort();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!schema || !patient || lock.current) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const bloodPressure = String(data.get("blood_pressure") ?? "").trim();
    const match = bloodPressure.match(
      /^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/,
    );
    if (bloodPressure && !match) {
      setError("혈압은 112/72 형식으로 입력해 주세요.");
      return;
    }
    const notes = String(data.get("notes") ?? "").trim();
    if (!notes) {
      setError("검진 내용을 입력해 주세요.");
      return;
    }
    const weight = String(data.get("weight") ?? "").trim();
    let nextAppointment: DoctorRecordCreateDTO["next_appointment"] = null;
    if (includeAppointment) {
      const date = new Date(`${data.get("scheduled_date")}T${data.get("scheduled_time")}:00+09:00`);
      if (!Number.isFinite(date.getTime()) || date.getTime() <= Date.now()) {
        setError("다음 방문 일시는 현재보다 이후로 선택해 주세요.");
        return;
      }
      nextAppointment = {
        scheduled_at: date.toISOString(),
        title: String(data.get("appointment_title")).trim(),
        memo: String(data.get("appointment_memo") ?? "").trim(),
      };
      if (!window.confirm(`다음 방문 일정을 함께 저장할까요?\n${data.get("scheduled_date")} ${data.get("scheduled_time")} (한국 시간) · ${nextAppointment.title}`)) return;
    }
    const values = {
      visit_date: String(data.get("visit_date")),
      title: String(data.get("title")).trim(),
      notes,
      test_results: String(data.get("test_results") ?? "").trim(),
      feature_schema_version: schema.version,
      features: {
        systolic_bp_mmhg: match ? Number(match[1]) : null,
        diastolic_bp_mmhg: match ? Number(match[2]) : null,
        maternal_weight_kg: weight ? Number(weight) : null,
      },
      next_appointment: nextAppointment,
    };
    const fingerprint = JSON.stringify(values);
    if (lastSubmission.current?.fingerprint !== fingerprint)
      lastSubmission.current = { fingerprint, key: crypto.randomUUID() };
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await createDoctorRecordApi(pregnancyId, {
        ...values,
        submission_key: lastSubmission.current.key,
      });
      notify(
        includeAppointment
          ? "검진 기록과 다음 방문 일정을 저장했습니다."
          : "검진 기록을 저장했습니다.",
      );
      form.reset();
      setIncludeAppointment(false);
      lastSubmission.current = null;
      router.replace(`/patients/${pregnancyId}/records`);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "검진을 저장하지 못했습니다.",
      );
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }
  if (!patient) return <PatientUnavailable />;
  if (patient.status === "ended")
    return (
      <>
        <PatientNavigation patient={patient} />
        <Card>
          <EmptyState
            title="관리가 종료된 임신입니다"
            description="이 임신의 기존 검진 기록을 조회할 수 있습니다."
          />
        </Card>
      </>
    );
  return (
    <>
      <PatientNavigation patient={patient} />
      <form
        onSubmit={submit}
        className="grid items-start gap-6 grid-cols-[minmax(0,1fr)_280px]"
      >
        <div className="space-y-6">
          <Card
            title="새 검진 기록"
            description="검진 결과와 다음 방문 계획을 한 번에 남깁니다."
          >
            <fieldset disabled={busy} className="grid gap-5 grid-cols-2">
              <VisitDateField name="visit_date" label="검진일 *" kind="exam" defaultValue={todayKST()} />
              <Field label="검진명 *">
                <input
                  name="title"
                  required
                  maxLength={100}
                  placeholder="예: 정기 산전 검진"
                  className={inputClass}
                />
              </Field>
              <Field label="혈압 (mmHg)">
                <input
                  name="blood_pressure"
                  inputMode="text"
                  placeholder="예: 112/72"
                  className={inputClass}
                />
              </Field>
              <Field label="체중 (kg)">
                <input
                  name="weight"
                  type="number"
                  min={0}
                  max={500}
                  step={0.1}
                  placeholder="예: 63.2"
                  className={inputClass}
                />
              </Field>
              <div className="sm:col-span-2">
                <Field label="검진 내용 *">
                  <textarea
                    name="notes"
                    required
                    maxLength={10000}
                    rows={5}
                    placeholder="검진 내용과 관찰 사항을 기록해 주세요."
                    className={inputClass}
                  />
                </Field>
              </div>
              <div className="sm:col-span-2">
                <Field label="검사 결과">
                  <textarea
                    name="test_results"
                    maxLength={10000}
                    rows={4}
                    placeholder="검사 항목과 결과를 입력해 주세요."
                    className={inputClass}
                  />
                </Field>
              </div>
            </fieldset>
          </Card>
          <Card
            title="다음 방문 일정"
            action={<CalendarDays size={18} className="text-[#80A8AA]" />}
          >
            <fieldset disabled={busy}>
              <label className="flex items-center gap-3 text-sm text-[#49616E]">
                <input
                  type="checkbox"
                  checked={includeAppointment}
                  onChange={(event) =>
                    setIncludeAppointment(event.target.checked)
                  }
                  className="size-4 accent-[#168B86]"
                />
                다음 검진 일정도 함께 등록하기
              </label>
              {includeAppointment && (
                <div className="mt-5 grid gap-5 grid-cols-2">
                  <VisitDateField name="scheduled_date" label="방문 날짜 *" kind="appointment" />
                  <VisitTimeField />
                  <Field label="방문 내용 *">
                    <input
                      name="appointment_title"
                      required
                      maxLength={200}
                      defaultValue="정기 산전 검진"
                      className={inputClass}
                    />
                  </Field>
                  <div className="sm:col-span-2">
                    <Field label="의료진 메모">
                      <textarea
                        name="appointment_memo"
                        maxLength={2000}
                        rows={2}
                        className={inputClass}
                      />
                    </Field>
                  </div>
                </div>
              )}
            </fieldset>
          </Card>
          {!schema && !error && (
            <p role="status" className="text-sm text-[#8297A2]">
              입력 정보를 확인하고 있습니다.
            </p>
          )}
          {error && (
            <p
              role="alert"
              className="rounded-xl bg-red-50 p-5 text-sm text-red-700"
            >
              {error}
            </p>
          )}
          <div className="flex justify-end gap-3">
            <LinkButton secondary href={`/patients/${pregnancyId}/records`}>
              취소
            </LinkButton>
            <Button type="submit" disabled={!schema || busy}>
              <Save size={16} />
              {busy ? "저장 중…" : "검진 기록 저장"}
            </Button>
          </div>
        </div>
        <aside>
          <Card title="기록과 예측 연결">
            <p className="text-sm leading-7 text-[#6F8793]">
              저장한 검진 기록을 기준으로 모델의 예측 결과와 항목별 기여도를
              연결합니다.
            </p>
            <p className="mt-5 rounded-xl bg-[#F3F0FB] p-4 text-xs leading-6 text-[#8E7EB7]">
              모델 미연결 · 예측 결과 대기
            </p>
          </Card>
        </aside>
      </form>
    </>
  );
}
