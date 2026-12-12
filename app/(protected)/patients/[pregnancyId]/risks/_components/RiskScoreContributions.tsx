import type { FeatureSpec, ScoreContributionDTO } from "@/types/doctor/doctor-record.type";

function formatImpact(impact: number) {
  if (impact === 0) return "0점";
  const sign = impact > 0 ? "+" : "−";
  const magnitude = Math.abs(impact);
  return magnitude < 0.01 ? `${sign}0.01점 미만` : `${sign}${magnitude.toFixed(2)}점`;
}

function formatInput(key: string, value: number, unit: string) {
  if (key === "smoking_years_at_registration" && value === 0) return "흡연 이력 없음 (0년)";
  if (key === "gestational_age_days") return `${Math.floor(value / 7)}주 ${value % 7}일`;
  return `${value.toLocaleString("ko-KR", { maximumFractionDigits: 2 })} ${unit}`.trim();
}

export default function RiskScoreContributions({
  features,
  contributions,
}: {
  features: FeatureSpec[];
  contributions?: ScoreContributionDTO[];
}) {
  const rows = (contributions ?? []).flatMap((item) => {
    const spec = features.find((feature) => feature.key === item.key && feature.enabled);
    // 기여도 전용 항목은 검진 입력 카탈로그에 추가하지 않고 저장된 표시 이름과 단위를 사용합니다.
    const label = item.label ?? spec?.label;
    const unit = item.unit ?? spec?.unit ?? "";
    return label && Number.isFinite(item.value) && Number.isFinite(item.score_impact_points) && item.score_impact_points !== 0
      ? [{ ...item, label, unit }]
      : [];
  }).sort((a, b) => Math.abs(b.score_impact_points) - Math.abs(a.score_impact_points));
  if (!rows.length && contributions) return null;
  // 이 검진의 최대 절댓값을 기준으로 양쪽 막대에 같은 눈금을 적용합니다.
  const max = Math.max(0.01, ...rows.map((row) => Math.abs(row.score_impact_points)));

  return (
    <section className="rounded-2xl border border-[#E0E8EC] bg-white p-6">
      <h2 className="font-semibold text-[#294451]">이번 예측의 모델 점수 기여도</h2>
      {!contributions ? (
        <p className="mt-2 text-sm text-[#58727F]">저장된 점수 영향력이 없습니다. 다시 계산한 결과부터 표시됩니다.</p>
      ) : (
        <>
          <p className="mt-2 text-sm leading-6 text-slate-700">
            각 항목의 기여분을 뺐을 때와 비교한 점수 차이입니다. 막대가 길수록 영향이 크며 항목별 점수 차이는 합산하지 않습니다.
          </p>
          <div aria-hidden="true" className="mt-4 grid grid-cols-[minmax(8rem,1fr)_minmax(7rem,2fr)_6rem] items-center gap-3 text-xs text-[#58727F]">
            <span />
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-1">
              <span className="text-right font-semibold text-blue-800">점수를 낮춘 방향</span>
              <span className="text-[#294451]">0</span>
              <span className="font-semibold text-orange-900">점수를 높인 방향</span>
            </div>
          </div>
          <ul className="mt-1 divide-y divide-[#EDF2F4]">
            {rows.map(({ key, label, unit, value, score_impact_points: impact }) => (
              <li key={key} className="grid grid-cols-[minmax(8rem,1fr)_minmax(7rem,2fr)_6rem] items-center gap-3 py-2.5">
                <div className="min-w-0 text-sm font-semibold text-slate-900">
                  {label}
                  <span className="mt-0.5 block text-xs font-normal tabular-nums text-slate-700">
                    {formatInput(key, value, unit)}
                  </span>
                </div>
                <div aria-hidden="true" className="relative h-5 rounded-md bg-slate-100">
                  <div className="absolute inset-y-0 left-1/2 w-px bg-[#8297A2]" />
                  <div
                    className={`absolute top-1 bottom-1 min-w-0.5 rounded-sm ${impact < 0 ? "right-1/2 bg-blue-700" : "left-1/2 bg-orange-700"}`}
                    style={{ width: `${Math.abs(impact) * 50 / max}%` }}
                  />
                </div>
                <span className={`text-right text-sm font-semibold tabular-nums ${impact < 0 ? "text-blue-800" : "text-orange-900"}`}>
                  <span className="sr-only">{impact < 0 ? "점수 낮춤 " : "점수 높임 "}</span>{formatImpact(impact)}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
