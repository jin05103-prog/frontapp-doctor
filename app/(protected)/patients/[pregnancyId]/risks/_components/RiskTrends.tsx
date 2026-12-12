"use client";

import Link from "next/link";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { useDoctor } from "@/components/doctor/DoctorProvider";
import {
  PatientNavigation,
  PatientUnavailable,
} from "@/components/doctor/PatientNavigation";
import { Button, EmptyState } from "@/components/doctor/DoctorUI";
import { findDoctorPatient, doctorDate } from "@/lib/doctor";
import type { RiskKind } from "@/types/doctor/doctor-record.type";
import { recalculateRecordRiskApi } from "@/api/doctor/doctor-record.api";
import usePatientRecords from "../../_components/usePatientRecords";
import RiskGraph, { predictionStatus, predictionValue } from "./RiskGraph";
import RiskFeatureTable from "./RiskFeatureTable";
import RiskScoreContributions from "./RiskScoreContributions";
import { isPretermDistanceScore, pretermMaeByModel, riskTone } from "@/lib/doctor-risk";

export default function RiskTrends({ pregnancyId }: { pregnancyId: string }) {
  const { state } = useDoctor();
  const patient = findDoctorPatient(state, pregnancyId);
  const { records, schema, loading, error, refresh } = usePatientRecords(
    pregnancyId,
    Boolean(patient),
  );
  const [kind, setKind] = useState<RiskKind>("MATERNAL");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [recalculating, setRecalculating] = useState(false);
  const [actionMessage, setActionMessage] = useState("");
  const search = useSearchParams();
  if (!patient) return <PatientUnavailable />;
  const selected =
    records.find(
      (record) => record.id === (selectedId ?? Number(search.get("recordId"))),
    ) ?? records.at(-1);
  const index = selected
    ? records.findIndex((record) => record.id === selected.id)
    : -1;
  const previous = index > 0 ? records[index - 1] : undefined;
  const prediction = selected?.predictions.find(
    (run) => run.risk_kind === kind,
  );
  const value = predictionValue(prediction);
  const result = prediction?.result;
  const deliveryWeeks = result?.predicted_delivery_weeks;
  const tone = riskTone(prediction);
  const mae = pretermMaeByModel[prediction?.model_version ?? ""];
  const previousPrediction = previous?.predictions.find(
    (run) => run.risk_kind === kind,
  );
  const comparable =
    prediction?.model_version === previousPrediction?.model_version &&
    prediction?.feature_schema_version ===
      previousPrediction?.feature_schema_version &&
    prediction?.output_kind === previousPrediction?.output_kind &&
    prediction?.output_definition === previousPrediction?.output_definition;
  const previousValue = comparable ? predictionValue(previousPrediction) : null;
  const delta =
    value != null && previousValue != null ? value - previousValue : null;

  async function recalculate() {
    if (!selected || recalculating) return;
    setRecalculating(true);
    setActionMessage("");
    try {
      await recalculateRecordRiskApi(pregnancyId, selected.id);
      refresh();
    } catch (cause) {
      setActionMessage(cause instanceof Error ? cause.message : "다시 계산할 수 없습니다.");
    } finally {
      setRecalculating(false);
    }
  }
  return (
    <>
      <PatientNavigation patient={patient} />
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex gap-3">
          <Button
            variant={kind === "MATERNAL" ? "primary" : "secondary"}
            onClick={() => setKind("MATERNAL")}
          >
            산모 건강
          </Button>
          <Button
            variant={kind === "PRETERM" ? "primary" : "secondary"}
            onClick={() => setKind("PRETERM")}
          >
            조산 위험
          </Button>
        </div>
        <button
          type="button"
          onClick={refresh}
          disabled={loading}
          className="text-sm text-[#6F8793] underline underline-offset-4"
        >
          검진 새로고침
        </button>
      </div>
      {error ? (
        <p
          role="alert"
          className="rounded-xl bg-red-50 p-5 text-sm text-red-700"
        >
          {error}
        </p>
      ) : loading ? (
        <p role="status" className="py-12 text-center text-[#879BA6]">
          검진별 입력값을 불러오고 있습니다.
        </p>
      ) : (
        <>
          <RiskGraph
            records={records}
            kind={kind}
            selectedId={selected?.id}
            onSelect={setSelectedId}
          />
          {selected && schema ? (
            <div className="mt-6 grid items-start gap-5 lg:grid-cols-[minmax(240px,1fr)_minmax(0,2.4fr)]">
              <section className="rounded-2xl border border-[#E0E8EC] bg-white p-6">
                <h2 className="font-semibold text-[#294451]">
                  선택한 검진 결과
                </h2>
                <p className="mt-4 text-xs text-[#879BA6]">
                  {doctorDate(selected.visited_at)}
                </p>
                <p className="mt-2 text-sm text-[#58727F]">{selected.title}</p>
                <div className="mt-6 flex flex-wrap items-center gap-3">
                <p className="text-4xl font-semibold tabular-nums text-slate-800" style={{ color: tone?.color }}>
                  {value == null ? "—" : value.toFixed(1)}
                  {value != null && (
                    <span className="ml-2 text-sm font-normal">
                      {prediction?.output_kind === "PROBABILITY"
                        ? "%"
                        : "/ 100"}
                    </span>
                  )}
                </p>
                {tone && <span className={`rounded-md border px-3 py-1 text-sm font-semibold ${tone.badge}`}>{tone.label}</span>}
                </div>
                <p className="mt-3 text-sm text-[#879BA6]">
                  {value == null ? predictionStatus(prediction) : prediction?.output_definition}
                </p>
                {(value != null || result?.reason) && !!result?.missing?.length && (
                  <p className="mt-3 text-xs leading-5 text-[#58727F]">미입력 · {result.missing.join(", ")}</p>
                )}
                {!!result?.out_of_range?.length && (
                  <div className="mt-3 text-xs leading-5 text-[#58727F]">
                    <p className="font-semibold text-[#294451]">모델 학습 범위 밖 입력</p>
                    <ul className="mt-1 space-y-1">
                      {result.out_of_range.map(({ key, label, value, min, max }) => (
                        <li key={key}>{label} {value} (학습 범위 {min}–{max})</li>
                      ))}
                    </ul>
                  </div>
                )}
                {!!result?.applied_rules?.length && (
                  <div className="mt-3 rounded-lg bg-amber-50 p-3 text-xs leading-5 text-[#63462F]">
                    <p className="font-semibold">모델에 설정된 보정 규칙</p>
                    {result.model_score_0_100 != null && (
                      <p>규칙 적용 전 모델 점수 {result.model_score_0_100.toFixed(1)}점</p>
                    )}
                    <ul className="mt-1 space-y-1">
                      {result.applied_rules.map(({ description }, index) => <li key={index}>{description}</li>)}
                    </ul>
                  </div>
                )}
                {deliveryWeeks != null && (
                  <p className="mt-3 text-sm text-[#58727F]">예측 분만 주수 · {deliveryWeeks.toFixed(1)}주</p>
                )}
                {kind === "PRETERM" && (
                  <dl className="mt-3 space-y-2 rounded-lg bg-[#F3F7F8] p-3 text-xs">
                    <div className="flex flex-wrap justify-between gap-x-3">
                      <dt className="text-[#58727F]">40주 기준 예정일</dt>
                      <dd className="font-semibold tabular-nums">{doctorDate(patient.dueDateAt40Weeks)}</dd>
                    </div>
                    <div className="flex flex-wrap justify-between gap-x-3">
                      <dt className="text-[#58727F]">예측 분만일 (연구용)</dt>
                      <dd className="font-semibold tabular-nums">{doctorDate(prediction?.predicted_delivery_date ?? "")}</dd>
                    </div>
                  </dl>
                )}
                {isPretermDistanceScore(prediction) && value != null && (
                  <p className="mt-2 text-xs leading-5 text-slate-700">
                    연구용 표시 구간입니다. 37주 미만은 위험, 37~38주는 주의, 38주 초과는 안전으로 표시합니다.
                    {mae != null && ` 테스트 데이터 평균 절대오차는 ${mae.toFixed(2)}주였습니다.`}
                  </p>
                )}
                <dl className="mt-6 space-y-4 border-t border-[#E7EDF1] pt-5 text-xs">
                  <div className="flex justify-between gap-3">
                    <dt className="text-[#879BA6]">이전 결과</dt>
                    <dd>
                      {previousValue == null
                        ? "—"
                        : `${previousValue.toFixed(1)}${prediction?.output_kind === "PROBABILITY" ? "%" : "점"}`}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-[#879BA6]">이전 검진 대비</dt>
                    <dd
                      className={
                        delta != null && delta > 0
                          ? "text-[#BE7848]"
                          : "text-[#168B86]"
                      }
                    >
                      {delta == null
                        ? "—"
                        : `${delta > 0 ? "+" : ""}${delta.toFixed(1)}${prediction?.output_kind === "PROBABILITY" ? "%p" : "점"}`}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-[#879BA6]">이전 검진</dt>
                    <dd>
                      {previous ? doctorDate(previous.visited_at) : "없음"}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-[#879BA6]">검진 번호</dt>
                    <dd>
                      #{selected.id} · v{selected.record_version}
                    </dd>
                  </div>
                </dl>
                {patient.status === "active" && selected.feature_schema_version === schema.version && (
                  <div className="mt-6">
                    <Button variant="secondary" disabled={recalculating} onClick={() => void recalculate()}>
                      {recalculating ? "계산 중…" : "이 검진 위험도 다시 계산"}
                    </Button>
                    {actionMessage && <p role="alert" className="mt-2 text-sm text-red-700">{actionMessage}</p>}
                  </div>
                )}
                <Link
                  href={`/patients/${pregnancyId}/records?recordId=${selected.id}`}
                  className="mt-6 inline-block text-sm text-[#168B86] underline underline-offset-4"
                >
                  원본 검진 기록 보기
                </Link>
              </section>
              <div className="min-w-0 space-y-5">
                {prediction?.output_kind === "RISK_INDEX" && value != null && (
                  <RiskScoreContributions
                    features={schema.features}
                    contributions={prediction.explanation?.score_contributions}
                  />
                )}
                <RiskFeatureTable
                  features={schema.features.filter((feature) =>
                    feature.supported_versions.includes(selected.feature_schema_version),
                  )}
                  current={selected}
                  previous={previous}
                />
              </div>
            </div>
          ) : (
            <div className="mt-6 rounded-2xl border border-[#E0E8EC] bg-white">
              <EmptyState
                title="비교할 검진 기록이 없습니다"
                description="검진을 저장하면 날짜별 측정값과 모델 결과를 확인할 수 있습니다."
              />
            </div>
          )}
          <p className="mt-5 text-xs text-[#92A3AD]">
            본인이 작성한 최근 100개 검진을 표시합니다. 모델 결과는 연구용 추정이며 NESTEP 진료 데이터에서의 성능은 아직 확인되지 않았습니다.
          </p>
        </>
      )}
    </>
  );
}
