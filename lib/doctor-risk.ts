import type { RiskPredictionDTO } from "@/types/doctor/doctor-record.type";

export const riskTones = {
  low: { label: "안전", maternalLabel: "저위험", color: "#0E7163", badge: "border-emerald-200 bg-emerald-50 text-emerald-900" },
  watch: { label: "주의", maternalLabel: "중위험", color: "#9A4A00", badge: "border-amber-300 bg-amber-50 text-amber-900" },
  high: { label: "위험", maternalLabel: "고위험", color: "#AA2632", badge: "border-red-200 bg-red-50 text-red-900" },
};

// 백엔드의 37주 기준 거리 점수 산식과 같은 축에 표시합니다.
const pretermScore = (weeks: number) => 100 / (1 + Math.exp((weeks - 37) / 1.5));
export const pretermBands = { watch: pretermScore(38), high: pretermScore(37) };
// 테스트 MAE는 실제 오차 분포를 요약한 값이며 개별 예측의 오차 범위로 쓰지 않습니다.
export const pretermMaeByModel: Record<string, number> = { "cpp-22-catboost-4x-20261210": 2.292904396618728 };

export function isPretermDistanceScore(run?: RiskPredictionDTO) {
  return run?.risk_kind === "PRETERM" && run.output_kind === "RISK_INDEX" &&
    run.output_definition?.startsWith("37주 기준 거리 점수");
}

export function riskTone(run?: RiskPredictionDTO) {
  if (run?.status !== "SUCCEEDED") return;
  if (run.risk_kind === "MATERNAL") {
    const level = run.result?.risk_level;
    if (level == null) return;
    const tone = [riskTones.low, riskTones.watch, riskTones.high][level];
    return tone && { ...tone, label: tone.maternalLabel };
  }
  const weeks = run.result?.predicted_delivery_weeks;
  if (!isPretermDistanceScore(run) || weeks == null || !Number.isFinite(weeks)) return;
  // 표시 구간에는 반올림 전 예측 주수를 사용합니다.
  return weeks < 37 ? riskTones.high : weeks <= 38 ? riskTones.watch : riskTones.low;
}
