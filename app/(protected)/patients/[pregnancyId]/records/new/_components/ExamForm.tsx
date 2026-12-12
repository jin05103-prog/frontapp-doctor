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
import { ExamTitleField } from "@/components/doctor/ExamTitleField";
import { VisitDateField, VisitTimeField } from "@/components/doctor/VisitDateTimeFields";
import { findDoctorPatient, todayKST } from "@/lib/doctor";
import {
  createDoctorRecordApi,
  getFeatureSchemaApi,
  getExamBaselineApi,
} from "@/api/doctor/doctor-record.api";
import type {
  FeatureSchemaDTO,
  FeatureSpec,
  ExamBaselineDTO,
  ExamBaselineSource,
  DoctorRecordCreateDTO,
} from "@/types/doctor/doctor-record.type";

const baselineSections = [
  { title: "키와 체중", keys: ["height_cm", "prepregnancy_weight_kg"] },
  { title: "흡연 이력", keys: ["smoking_years_at_registration"] },
  { title: "이전 임신", keys: ["last_pregnancy_end_weeks"] },
  { title: "상세 임신 이력 (선택)", keys: ["previous_pregnancies", "previous_live_births"], optional: true },
];

const baselineSourceLabels: Record<ExamBaselineSource, string> = {
  MATERNAL_REGISTRATION: "산모 임신 등록",
  CLINICIAN_BASELINE: "의료진 기본 정보",
};

function PregnancyHistory({ baseline, fields }: { baseline: ExamBaselineDTO; fields: FeatureSpec[] }) {
  const registered = baseline.pregnancy_history;
  const history = [
    { label: "이전 출산 횟수", value: registered.previous_births, unit: "회" },
    { label: "이전 조산 횟수", value: registered.previous_preterm_births, unit: "회" },
    { label: "이전 유산 횟수", value: registered.previous_miscarriages, unit: "회" },
  ].map((item) => ({
    ...item,
    source: item.value == null ? "" : baselineSourceLabels.MATERNAL_REGISTRATION,
  }));

  const detailedHistory = fields.filter((field) =>
    ["previous_stillbirths", "previous_neonatal_deaths"].includes(field.key)
    && baseline.values[field.key] != null,
  ).map((spec) => {
    const source = baseline.value_sources[spec.key];
    return {
      label: spec.label,
      value: baseline.values[spec.key],
      unit: spec.unit,
      source: source ? baselineSourceLabels[source] : "",
    };
  });

  return (
    <section className="mb-5 rounded-xl bg-[#F4F8F9] px-4 py-3">
      <h3 className="text-sm font-semibold text-[#294451]">이전 임신·출산 이력</h3>
      <dl className="mt-2 divide-y divide-[#E3EBEE] text-sm">
        {[...history, ...detailedHistory].map(({ label, value, unit, source }) => (
          <div key={label} className="flex items-center justify-between gap-4 py-2.5">
            <dt className="text-[#49616E]">{label}</dt>
            <dd className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1 text-right">
              {source && <span className="text-xs text-[#58727F]">{source}</span>}
              <span className="font-semibold tabular-nums">{value == null ? "미기록" : value + unit}</span>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function MeasurementField({ spec, value, onValueChange }: {
  spec: FeatureSpec;
  value?: string;
  onValueChange?: (value: string) => void;
}) {
  return (
    <Field label={spec.unit ? spec.label + " (" + spec.unit + ")" : spec.label} hint={spec.note ?? undefined}>
      <input
        name={spec.key}
        value={value}
        onChange={onValueChange ? (event) => onValueChange(event.currentTarget.value) : undefined}
        type="number"
        min={spec.minimum}
        max={spec.maximum}
        step={spec.step === 1 ? 1 : "any"}
        placeholder="미입력"
        className={inputClass}
      />
    </Field>
  );
}

export default function ExamForm({ pregnancyId }: { pregnancyId: string }) {
  const { state, notify } = useDoctor();
  const patient = findDoctorPatient(state, pregnancyId);
  const router = useRouter();
  const [baselineRequest, setBaselineRequest] = useState<{
    key: string;
    data?: ExamBaselineDTO;
    error?: string;
  }>();
  const [baselineEdits, setBaselineEdits] = useState<Record<string, string>>({});
  const [baselineRevision, setBaselineRevision] = useState(0);
  // 다른 임신이나 재조회 전의 기본 정보는 현재 폼의 초기값으로 사용하지 않습니다.
  const baselineKey = [pregnancyId, baselineRevision].join(":");
  const baselineState = baselineRequest?.key === baselineKey ? baselineRequest : undefined;
  const baseline = baselineState?.data;
  const waitingForEditedBaseline = !baseline && Object.keys(baselineEdits).length > 0;
  const canLoadBaseline = patient?.status === "active";
  const [schema, setSchema] = useState<FeatureSchemaDTO | null>(null);
  const baselineFields = schema?.features.filter((spec) => spec.enabled && spec.source === "baseline") ?? [];
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [includeAppointment, setIncludeAppointment] = useState(false);
  const lock = useRef(false);
  // 저장 응답이 끊겨도 같은 입력의 재시도에는 같은 제출 키를 보냅니다.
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

  useEffect(() => {
    if (!canLoadBaseline) return;
    const controller = new AbortController();
    getExamBaselineApi(pregnancyId, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setBaselineRequest({ key: baselineKey, data });
      })
      .catch((cause) => {
        if (!controller.signal.aborted)
          setBaselineRequest({
            key: baselineKey,
            error: cause instanceof Error ? cause.message : "산모 기본 정보를 불러오지 못했습니다.",
          });
      });
    return () => controller.abort();
  }, [baselineKey, canLoadBaseline, pregnancyId]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!schema || !patient || waitingForEditedBaseline || lock.current) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const notes = String(data.get("notes") ?? "").trim();
    if (!notes) {
      setError("검진 내용을 입력해 주세요.");
      return;
    }
    const features: DoctorRecordCreateDTO["features"] = {};
    for (const spec of schema.features.filter((spec) => spec.enabled && !spec.input_hidden && spec.source !== "legacy")) {
      if (spec.source === "baseline" && (!baseline || !Object.hasOwn(baselineEdits, spec.key))) continue;
      const raw = String(data.get(spec.key) ?? "").trim();
      if (raw && (spec.source !== "baseline" || Number(raw) !== baseline?.values[spec.key])) {
        features[spec.key] = Number(raw);
      }
    }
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
      test_results: "",
      private_memo: String(data.get("private_memo") ?? "").trim(),
      feature_schema_version: schema.version,
      features,
      next_appointment: nextAppointment,
    };
    const fingerprint = JSON.stringify(values);
    if (lastSubmission.current?.fingerprint !== fingerprint)
      lastSubmission.current = { fingerprint, key: crypto.randomUUID() };
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const saved = await createDoctorRecordApi(pregnancyId, {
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
      router.replace(`/patients/${pregnancyId}/records?recordId=${saved.id}`);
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
              <ExamTitleField />
              <div className="col-span-2 border-t border-[#E7EDF1] pt-4">
                <h3 className="text-sm font-semibold text-[#294451]">이번 검진 측정값</h3>
                <p className="mb-4 mt-1 text-xs text-[#58727F]">이번 검진에서 확인한 수치만 입력해 주세요.</p>
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {schema?.features.filter((spec) => spec.enabled && spec.source === "visit")
                    .map((spec) => <MeasurementField key={spec.key} spec={spec} />)}
                </div>
              </div>
              <div className="sm:col-span-2">
                <Field label="검진 내용 및 결과 (산모에게 표시) *">
                  <textarea
                    name="notes"
                    required
                    maxLength={20002}
                    rows={5}
                    placeholder="산모에게 전달할 검진 내용과 검사 결과를 기록해 주세요."
                    className={inputClass}
                  />
                </Field>
              </div>
              <div className="sm:col-span-2">
                <Field label="내 검진 메모 (비공개)" hint="작성한 의료진만 볼 수 있습니다.">
                  <textarea
                    name="private_memo"
                    maxLength={10000}
                    rows={4}
                    placeholder="추후 확인이나 진료에 참고할 내용을 기록해 주세요."
                    className={inputClass}
                  />
                </Field>
              </div>
            </fieldset>
          </Card>
          <Card title="산모 기본 정보">
            {baseline && <PregnancyHistory baseline={baseline} fields={baselineFields} />}
            {!baselineState && <p role="status" className="text-sm text-[#58727F]">저장된 기본 정보를 불러오는 중입니다.</p>}
            {baselineState?.error && (
              <p role="alert" className="text-sm text-red-700">
                {baselineState.error}{" "}
                <button type="button" className="underline" onClick={() => setBaselineRevision((value) => value + 1)}>다시 불러오기</button>
              </p>
            )}
            {baseline && (
              <details>
                <summary className="cursor-pointer text-sm font-semibold text-[#168B86]">
                  {Object.keys(baseline.values).length ? "저장된 기본 정보 확인·수정" : "기본 정보 입력"}
                </summary>
                <p className="my-4 text-sm leading-6 text-[#6F8793]">
                  산모가 입력하거나 의료진이 저장한 값은 다음 검진에 자동으로 채워집니다. 비어 있거나 수정할 항목만 입력해 주세요.
                </p>
                <p className="mb-5 text-xs text-[#58727F]">확인되지 않은 값은 비워 주세요. 이력이 없다고 확인한 횟수는 0을 입력합니다.</p>
                <div className="space-y-5">
                  {baselineSections.map(({ title, keys, optional }) => {
                    const inputs = (
                      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                        {keys.map((key) => {
                          const spec = baselineFields.find((field) => field.key === key && !field.input_hidden);
                          if (!spec) return null;
                          const source = baseline.value_sources[key];
                          const note = [source && "저장 출처 · " + baselineSourceLabels[source], spec.note]
                            .filter(Boolean).join(" ");
                          return (
                            <MeasurementField
                              key={key}
                              spec={{ ...spec, note }}
                              value={baselineEdits[key] ?? String(baseline.values[key] ?? "")}
                              onValueChange={(value) => setBaselineEdits((edits) => ({ ...edits, [key]: value }))}
                            />
                          );
                        })}
                      </div>
                    );
                    return optional ? (
                      <details key={title} className="rounded-xl border border-[#E7EDF1] p-4">
                        <summary className="cursor-pointer text-sm font-semibold text-[#294451]">{title}</summary>
                        <p className="mb-4 mt-2 text-xs leading-5 text-[#58727F]">
                          이전 임신 총횟수와 살아서 태어난 아기 수를 기록으로 확인할 수 있을 때 입력합니다.
                        </p>
                        <fieldset disabled={busy}>{inputs}</fieldset>
                      </details>
                    ) : (
                      <fieldset key={title} disabled={busy} className="border-t border-[#E7EDF1] pt-3">
                        <legend className="pr-3 text-sm font-semibold text-[#294451]">{title}</legend>
                        {inputs}
                      </fieldset>
                    );
                  })}
                </div>
              </details>
            )}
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
                  <ExamTitleField
                    name="appointment_title"
                    label="방문 내용 *"
                    initialTitle="정기 산전 검진"
                    maxLength={200}
                  />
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
            <Button type="submit" disabled={!schema || busy || waitingForEditedBaseline}>
              <Save size={16} />
              {busy ? "저장 중…" : "검진 기록 저장"}
            </Button>
          </div>
        </div>
        <aside>
          <Card title="기록과 예측 연결">
            <p className="text-sm leading-7 text-[#6F8793]">
              측정값을 저장하면 산모 위험지수와 조산 추정 결과를 계산합니다. 입력값이 부족해도 검진 기록은 저장됩니다.
            </p>
            <p className="mt-5 rounded-xl bg-[#F3F0FB] p-4 text-xs leading-6 text-[#8E7EB7]">
              모델 결과는 의료진 화면에서 연구용으로 표시됩니다.
            </p>
          </Card>
        </aside>
      </form>
    </>
  );
}
