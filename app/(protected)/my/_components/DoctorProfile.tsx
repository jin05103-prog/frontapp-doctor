"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, Pencil, ShieldCheck } from "lucide-react";
import { logoutDoctorApi, withdrawDoctorApi } from "@/api/auth/doctor-auth.api";
import { useDoctor } from "@/components/doctor/DoctorProvider";
import { Badge, Button, Card, PageHeader } from "@/components/doctor/DoctorUI";

function dateLabel(value: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(date);
}

function ProfileRows({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="divide-y divide-[#EEF2F4] text-sm">
      {rows.map(([label, value]) => (
        <div key={label} className="flex min-h-15 items-center justify-between gap-6 py-4">
          <dt className="shrink-0 text-[#8297A2]">{label}</dt>
          <dd className="min-w-0 break-words text-right leading-6 text-[#294451]">{value || "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function DoctorProfile() {
  const { state: { profile }, notify } = useDoctor();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  const verified = profile.verification === "verified";
  const statusLabel = verified ? "확인 완료" : profile.verification === "revision" ? "보완 필요" : "확인 대기";

  async function logout() {
    if (loggingOut || withdrawing) return;
    setLoggingOut(true);
    try {
      await logoutDoctorApi();
      router.replace("/login");
    } catch {
      notify("로그아웃하지 못했습니다. 다시 시도해 주세요.", "error");
    } finally {
      setLoggingOut(false);
    }
  }

  async function withdraw() {
    if (loggingOut || withdrawing) return;
    if (!window.confirm("회원 탈퇴를 진행할까요?\n탈퇴 후에는 로그인할 수 없으며 산모가 새 연결이나 일정 등록 시 이 계정을 선택할 수 없습니다. 기존 검진과 일정 기록은 보관됩니다.")) return;
    setWithdrawing(true);
    try {
      await withdrawDoctorApi();
      window.location.replace("/login");
    } catch {
      setWithdrawing(false);
      notify("회원 탈퇴를 완료하지 못했습니다. 다시 시도해 주세요.", "error");
    }
  }

  return (
    <>
      <PageHeader title="내 프로필" description="개인 계정과 의료진 자격 정보를 확인합니다."
        action={<Button variant="secondary" onClick={logout} disabled={loggingOut || withdrawing}><LogOut size={16} aria-hidden="true" />{loggingOut ? "로그아웃 중" : "로그아웃"}</Button>} />

      <section aria-label="의료진 프로필 요약" className="flex min-h-30 flex-wrap items-center gap-5 rounded-2xl bg-[#E7F2F1] px-7 py-6">
        <span aria-hidden="true" className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-white text-2xl font-semibold text-[#409D92]">{profile.name.slice(0, 1) || "—"}</span>
        <div className="min-w-0 flex-1">
          <h2 className="break-words text-xl font-bold text-[#294451]">{profile.name || "의료진"} 의료진</h2>
          <p className="mt-2 text-sm leading-6 text-[#6B9299]">{[profile.hospital, profile.department].filter(Boolean).join(" · ") || "소속 정보 없음"}</p>
        </div>
        <Badge>개인 의료진 계정</Badge>
      </section>

      <div className="mt-6 grid items-stretch gap-6 grid-cols-2">
        <Card title="계정 정보" action={<Button variant="ghost" disabled title="계정 정보 수정은 준비 중입니다."><Pencil size={14} aria-hidden="true" />수정</Button>}>
          <ProfileRows rows={[
            ["이름", profile.name],
            ["이메일", profile.email],
            ["휴대전화", profile.phone],
            ["프로바이더", profile.provider.toUpperCase()],
            ["가입일", dateLabel(profile.createdAt)],
          ]} />
        </Card>
        <Card title="자격 및 소속" action={<span className="flex h-10 items-center"><ShieldCheck size={20} className={verified ? "text-[#409D92]" : "text-[#AB7828]"} aria-label={`자격 ${statusLabel}`} /></span>}>
          <ProfileRows rows={[
            ["직종·전문 분야", profile.department],
            ["면허 번호", profile.license],
            ["소속 의료기관", profile.hospital],
            ["자격 상태", statusLabel],
            ["승인일", dateLabel(profile.reviewedAt)],
          ]} />
        </Card>
      </div>

      <Card title="계정 관리" className="mt-6">
        <div className="flex flex-wrap items-center justify-between gap-5">
          <p className="text-sm leading-6 text-[#78919E]">탈퇴하면 로그인과 새 산모 연결이 중단됩니다. 기존 검진과 일정 기록은 보관됩니다.</p>
          <Button variant="danger" onClick={withdraw} disabled={loggingOut || withdrawing}>{withdrawing ? "탈퇴 처리 중" : "회원 탈퇴"}</Button>
        </div>
      </Card>
      <Link href="/dashboard" className="mt-6 inline-flex min-h-11 items-center justify-center rounded-xl border border-[#DBE4E8] bg-white px-4 text-sm font-medium text-[#49616E] hover:bg-[#F6F9FA] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#168B86]">대시보드로 돌아가기</Link>
    </>
  );
}
