"use client";
import Link from "next/link";
import { doctorDate } from "@/lib/doctor";
import { useEffect, useState, type FormEvent } from "react";
import { searchPatientsApi } from "@/api/doctor/record-access.api";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  inputClass,
  PageHeader,
} from "@/components/doctor/DoctorUI";
import type {
  DirectoryPregnancyStatus,
  DirectoryResult,
} from "@/types/doctor/record-access.type";
const pregnancyStatusLabels = { active: "임신 중", ended: "임신 종료" };

type DirectoryLoadResult =
  | { key: string; data: DirectoryResult; error?: never }
  | { key: string; error: string; data?: never };

export default function PatientDirectory() {
  const [input, setInput] = useState("");
  const [birthInput, setBirthInput] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [excludeManagedInput, setExcludeManagedInput] = useState(false);
  const [excludeManaged, setExcludeManaged] = useState(false);
  const [statusInput, setStatusInput] = useState<DirectoryPregnancyStatus | "">(
    "",
  );
  const [query, setQuery] = useState("");
  const [pregnancyStatus, setPregnancyStatus] = useState<
    DirectoryPregnancyStatus | ""
  >("");
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<DirectoryLoadResult>();
  const [actionError, setActionError] = useState("");
  // 입력 중에는 조회하지 않고 제출한 조건·페이지와 일치하는 응답만 렌더링합니다.
  const key = JSON.stringify([query, birthDate, excludeManaged, pregnancyStatus, page, revision]);
  useEffect(() => {
    const controller = new AbortController();
    searchPatientsApi({ query, birthDate, excludeManaged, pregnancyStatus, page }, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        const lastPage = Math.max(1, Math.ceil(data.total / data.page_size));
        if (page > lastPage) {
          setPage(lastPage);
          return;
        }
        setResult({ key, data });
      })
      .catch((cause) => {
        if (!controller.signal.aborted)
          setResult({
            key,
            error:
              cause instanceof Error
                ? cause.message
                : "산모 목록을 불러오지 못했습니다.",
          });
      });
    return () => controller.abort();
  }, [query, birthDate, excludeManaged, pregnancyStatus, page, key]);
  const current = result?.key === key ? result : undefined;
  const filtered = Boolean(query || birthDate || pregnancyStatus || excludeManaged);
  const totalPages = current?.data
    ? Math.ceil(current.data.total / current.data.page_size)
    : 0;
  function refresh() {
    setRevision((v) => v + 1);
  }
  function showPage(nextPage: number) {
    setPage(nextPage);
    setActionError("");
    refresh();
  }
  function search(event: FormEvent) {
    event.preventDefault();
    const value = input.trim();
    if (value && !/^\d+$/.test(value) && value.length < 2) {
      setActionError("산모 이름 전체 또는 임신 ID를 입력해 주세요.");
      return;
    }
    setQuery(value);
    setBirthDate(birthInput);
    setExcludeManaged(excludeManagedInput);
    setPregnancyStatus(statusInput);
    showPage(1);
  }
  function resetSearch() {
    setInput("");
    setBirthInput("");
    setBirthDate("");
    setExcludeManagedInput(false);
    setExcludeManaged(false);
    setStatusInput("");
    setQuery("");
    setPregnancyStatus("");
    showPage(1);
  }
  return (
    <>
      <PageHeader
        title="산모 조회"
        description="이름 또는 임신 ID, 생년월일, 임신 상태를 함께 검색할 수 있습니다."
      />
      <Card title="산모 검색">
        <form
          onSubmit={search}
          className="grid gap-3 items-end md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(9rem,1fr)_10rem_auto]"
        >
          <Field label="산모 이름 또는 임신 ID">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={80}
              placeholder="산모 이름 전체 또는 임신 ID"

              className={inputClass}
            />
          </Field>
          <Field label="생년월일">
            <input type="date" value={birthInput} onChange={(event) => setBirthInput(event.target.value)} className={inputClass} />
          </Field>
          <Field label="임신 상태">
            <select
              value={statusInput}
              onChange={(e) =>
                setStatusInput(e.target.value as DirectoryPregnancyStatus | "")
              }

              className={inputClass}
            >
              <option value="">전체</option>
              <option value="active">임신 중</option>
              <option value="ended">임신 종료</option>
            </select>
          </Field>
          <div className="flex gap-2">
            <Button type="submit" className="whitespace-nowrap">
              검색
            </Button>
            <Button
              variant="secondary"
              onClick={resetSearch}
              disabled={!filtered && !input && !birthInput && !statusInput && !excludeManagedInput}
              className="whitespace-nowrap"
            >
              초기화
            </Button>
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700 md:col-span-2 xl:col-span-4">
            <input type="checkbox" checked={excludeManagedInput} onChange={(event) => setExcludeManagedInput(event.target.checked)} className="size-4 accent-teal-700" />
            내 담당 산모 제외
          </label>
        </form>
        <p className="mt-4 text-xs leading-6 text-[#63808C]">
          이름 전체와 생년월일을 함께 입력하면 동명이인을 좁힐 수 있습니다. 결과 행을 누르면 임신 정보를 확인할 수 있습니다.
        </p>
      </Card>
      {actionError && (
        <p
          role="alert"
          className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700"
        >
          {actionError}
        </p>
      )}
      <div className="mt-6">
        {!current ? (
          <p role="status" className="p-12 text-center text-sm text-[#8297A2]">
            산모 목록을 불러오고 있습니다.
          </p>
        ) : current.error !== undefined ? (
          <Card>
            <p role="alert" className="text-sm text-red-700">
              {current.error}
            </p>
            <Button variant="secondary" onClick={refresh}>
              다시 시도
            </Button>
          </Card>
        ) : current.data.items.length === 0 ? (
          <EmptyState
            title={filtered ? "검색 결과가 없습니다" : "등록된 임신이 없습니다"}
            description={
              filtered
                ? "검색어와 임신 상태를 확인해 주세요."
                : "산모가 임신 정보를 등록하면 여기에 표시됩니다."
            }
          />
        ) : (
          <Card
            title={filtered ? "검색 결과" : "등록된 임신"}
            description={`${filtered ? "" : "임신 등록 최신순 · "}총 ${current.data.total.toLocaleString("ko-KR")}건`}
            action={
              <Button
                variant="ghost"
                className="whitespace-nowrap"

                onClick={refresh}
              >
                목록 새로고침
              </Button>
            }
          >
            <ul className="divide-y divide-[#E7EDF1]">
              {current.data.items.map((row) => (
                <li key={row.pregnancy_id}>
                  <Link
                    href={`/directory/${row.pregnancy_id}`}
                    className="flex items-start justify-between gap-4 rounded-lg py-6 hover:bg-[#F4FAF9] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#168B86]"
                  >
                    <div>
                      <h3 className="flex flex-wrap items-center gap-2 font-semibold">
                        {row.mother_name}
                        <span className="text-xs font-normal text-[#63808C]">
                          임신 ID {row.pregnancy_id}
                        </span>
                        {row.pregnancy_status && (
                          <Badge
                            tone={
                              row.pregnancy_status === "active"
                                ? "teal"
                                : "neutral"
                            }
                          >
                            {pregnancyStatusLabels[row.pregnancy_status]}
                          </Badge>
                        )}
                      </h3>
                      <dl className="mt-4 grid grid-cols-4 gap-x-8 gap-y-3 text-sm">
                        {[
                          [
                            "임신 주수",
                            row.weeks == null
                              ? "기록 없음"
                              : `${row.weeks}주 ${row.days ?? 0}일`,
                          ],
                          [
                            "출산 예정일",
                            row.due_date ? doctorDate(row.due_date) : "미등록",
                          ],
                          ["태명", row.baby_names?.join(", ") || "미등록"],
                          [
                            "최근 검진",
                            row.last_visited_at
                              ? doctorDate(row.last_visited_at)
                              : "기록 없음",
                          ],
                        ].map(([label, value]) => (
                          <div key={label}>
                            <dt className="text-xs text-[#8297A2]">{label}</dt>
                            <dd className="mt-1 text-[#49616E]">{value}</dd>
                          </div>
                        ))}
                      </dl>
                      <p className="mt-3 text-xs text-[#8297A2]">
                        검진 기록 {row.record_count ?? 0}건
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
            {totalPages > 1 && (
              <nav
                aria-label="산모 목록 페이지"
                className="mt-5 flex items-center justify-center gap-4 border-t border-[#E7EDF1] pt-5"
              >
                <Button
                  variant="secondary"
                  disabled={page === 1}
                  onClick={() => showPage(page - 1)}
                >
                  이전
                </Button>
                <span aria-live="polite" className="text-sm tabular-nums">
                  {page} / {totalPages}
                </span>
                <Button
                  variant="secondary"
                  disabled={page >= totalPages}
                  onClick={() => showPage(page + 1)}
                >
                  다음
                </Button>
              </nav>
            )}
          </Card>
        )}
      </div>
    </>
  );
}
