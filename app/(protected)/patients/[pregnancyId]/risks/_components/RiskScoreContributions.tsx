import type { FeatureSpec, ScoreContributionDTO } from "@/types/doctor/doctor-record.type";

function formatImpact(impact: number) {
  if (impact === 0) return "0점";
  const sign = impact > 0 ? "+" : "−";
  const magnitude = Math.abs(impact);
  return magnitude < 0.01 ? `${sign}0.01점 미만` : `${sign}${magnitude.toFixed(2)}점`;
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
    return spec && Number.isFinite(item.value) && Number.isFinite(item.score_impact_points)
      ? [{ ...item, spec }]
      : [];
  });
  if (!rows.length && contributions) return null;
  const max = Math.max(0.01, ...rows.map((row) => Math.abs(row.score_impact_points)));

  return (
    <section className="rounded-2xl border border-[#E0E8EC] bg-white p-6">
      <h2 className="font-semibold text-[#294451]">이번 예측의 모델 점수 기여도</h2>
      {!contributions ? (
        <p className="mt-2 text-sm text-[#58727F]">저장된 점수 영향력이 없습니다. 다시 계산한 결과부터 표시됩니다.</p>
      ) : (
        <>
          <p className="mt-2 text-xs leading-5 text-[#58727F]">
            입력값과 점수 기여도를 함께 표시합니다. 막대는 항목별 기여분을 하나씩 제외했을 때와의 모델 점수 차이입니다.
          </p>
          <div aria-hidden="true" className="mt-4 grid grid-cols-[minmax(8rem,1fr)_minmax(7rem,2fr)_6rem] items-center gap-3 text-xs text-[#58727F]">
            <span />
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-1">
              <span className="text-right">점수 낮춤</span>
              <span className="text-[#294451]">0</span>
              <span>점수 높임</span>
            </div>
          </div>
          <ul className="mt-1 divide-y divide-[#EDF2F4]">
            {rows.map(({ key, spec, value, score_impact_points: impact }) => (
              <li key={key} className="grid grid-cols-[minmax(8rem,1fr)_minmax(7rem,2fr)_6rem] items-center gap-3 py-2.5">
                <div className="min-w-0 text-sm text-[#294451]">
                  {spec.label}
                  <span className="block text-xs tabular-nums text-[#58727F]">
                    {key === "smoking_years_at_registration" && value === 0
                      ? "입력값 · 흡연 이력 없음 (0년)"
                      : `입력값 · ${value.toLocaleString("ko-KR", { maximumFractionDigits: 2 })} ${spec.unit}`}
                  </span>
                </div>
                <div aria-hidden="true" className="relative h-4 rounded-sm bg-[#F1F5F6]">
                  <div className="absolute inset-y-0 left-1/2 w-px bg-[#8297A2]" />
                  <div
                    className={`absolute top-1 bottom-1 rounded-sm ${impact < 0 ? "right-1/2 bg-[#547E99]" : "left-1/2 bg-[#167E78]"}`}
                    style={{ width: `${Math.abs(impact) * 50 / max}%` }}
                  />
                </div>
                <span className="text-right text-xs font-semibold tabular-nums text-[#294451]">{formatImpact(impact)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
