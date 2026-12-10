import type {
  DoctorRecordDTO,
  FeatureSpec,
} from "@/types/doctor/doctor-record.type";

function display(value: number | null | undefined) {
  return value == null
    ? "미입력"
    : value.toLocaleString("ko-KR", { maximumFractionDigits: 2 });
}

export default function RiskFeatureTable({
  features,
  current,
  previous,
}: {
  features: FeatureSpec[];
  current: DoctorRecordDTO;
  previous?: DoctorRecordDTO;
}) {
  const inputRows = features.filter((feature) => feature.enabled && feature.source === "visit");
  return (
    <section className="min-w-0 rounded-2xl border border-[#E0E8EC] bg-white p-6">
      <h2 className="font-semibold text-[#294451]">검진 측정값 비교</h2>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-y border-[#E7EDF1] bg-[#F6F9FA] text-[#6F8793]">
            <tr>
              {["측정 항목", "이전 검진", "이번 검진", "변화"].map(
                (label) => (
                  <th
                    key={label}
                    className="px-2 py-3 font-medium whitespace-nowrap"
                  >
                    {label}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EDF2F4]">
            {inputRows.map((spec) => {
              const currentValue = current.feature_values[spec.key];
              const previousValue = previous?.feature_values[spec.key];
              const delta = currentValue != null && previousValue != null
                ? Number((currentValue - previousValue).toFixed(2))
                : null;
              return (
                <tr key={spec.key}>
                  <td className="px-2 py-4 leading-5 text-[#496976]">
                    {spec.label}
                    <span className="block text-[11px] text-[#92A3AD]">{spec.unit}</span>
                  </td>
                  <td className="px-2 py-4 text-[#879BA6]">
                    {previous ? display(previousValue) : "—"}
                  </td>
                  <td className="px-2 py-4">{display(currentValue)}</td>
                  <td className="px-2 py-4 tabular-nums text-[#496976]">
                    {delta == null ? "—" : `${delta > 0 ? "+" : ""}${display(delta)}`}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
