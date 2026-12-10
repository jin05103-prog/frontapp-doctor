"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { logoutDoctorApi } from "@/api/auth/doctor-auth.api";
import {
  ArrowUpRight,
  ChevronRight,
  LayoutDashboard,
  Link2,
  LogOut,
  Settings2,
  UsersRound,
  Search,
} from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { useDoctor } from "./DoctorProvider";
import { Card, LinkButton } from "./DoctorUI";

const links = [
  { label: "대시보드", href: "/dashboard", icon: LayoutDashboard },
  { label: "담당 산모", href: "/patients", icon: UsersRound },
  { label: "산모 조회", href: "/directory", icon: Search },
  { label: "연결 요청", href: "/patients/connect", icon: Link2 },
  { label: "내 프로필", href: "/my", icon: Settings2 },
];

const workspaceContent = "mx-auto max-w-[1680px] px-8";

export default function DoctorShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { state, notify, loading, loadError, refreshConnections } = useDoctor();
  const router = useRouter();
  const previousPath = useRef(pathname);

  // 공통 레이아웃이 유지되므로 화면 이동 때 연결 목록을 다시 요청합니다.
  useEffect(() => {
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;
    refreshConnections();
  }, [pathname, refreshConnections]);

  // 산모 웹에서 요청을 보낸 뒤 의료진 브라우저 탭으로 돌아올 때도 갱신합니다.
  useEffect(() => {
    let pendingRefresh: number | undefined;
    function refreshOnReturn() {
      window.clearTimeout(pendingRefresh);
      if (document.visibilityState === "visible") {
        pendingRefresh = window.setTimeout(refreshConnections, 100);
      }
    }
    document.addEventListener("visibilitychange", refreshOnReturn);
    window.addEventListener("focus", refreshOnReturn);
    return () => {
      window.clearTimeout(pendingRefresh);
      document.removeEventListener("visibilitychange", refreshOnReturn);
      window.removeEventListener("focus", refreshOnReturn);
    };
  }, [refreshConnections]);
  async function logout() {
    try {
      await logoutDoctorApi();
      router.replace("/login");
    } catch {
      notify("로그아웃하지 못했습니다. 다시 시도해 주세요.", "error");
    }
  }
  const active = pathname.startsWith("/directory")
    ? "/directory"
    : pathname.includes("/connect")
      ? "/patients/connect"
      : pathname.includes("/patients")
        ? "/patients"
        : pathname.includes("/my")
          ? "/my"
          : "/dashboard";
  const title = pathname.startsWith("/directory")
    ? pathname.endsWith("/history")
      ? "검진 정정 이력"
      : pathname === "/directory"
        ? "산모 조회"
        : pathname.includes("/records")
          ? "검진 기록"
          : "산모 상세"
    : pathname.includes("/appointments")
      ? "방문 일정"
      : pathname.includes("/records/") && pathname.endsWith("/edit")
        ? "검진 정정"
        : pathname.includes("/records/") && pathname.endsWith("/history")
          ? "검진 정정 이력"
          : pathname.includes("/records/new")
            ? "검진 입력"
            : pathname.includes("/risks")
              ? "위험도 추이"
              : pathname.includes("/end-request")
                ? "임신 종료"
                : pathname.includes("/records")
                  ? "기록 조회"
                  : links.find((item) => item.href === active)?.label;

  if (state.profile.verification !== "verified")
    return (
      <main className="min-h-screen bg-[#F4F7F9] px-8 py-20 text-center">
        <Card title="의료진 자격 확인이 필요합니다">
          <p className="mb-6 text-sm text-[#8A9BA5]">
            자격 확인 완료 상태에서 산모와 진료 화면을 이용할 수 있습니다.
          </p>
          <LinkButton href="/verification">인증 상태 확인</LinkButton>
        </Card>
      </main>
    );

  return (
    <div className="grid min-h-screen min-w-[1440px] grid-cols-[240px_minmax(0,1fr)] font-pretendard text-[#294451]">
      <aside className="sticky top-0 flex h-screen flex-col bg-[#122E3D] px-5 py-7 text-white">
        <Link
          href="/dashboard"
          className="mb-12 flex items-center gap-2.5 px-3 text-[23px] font-bold tracking-wide"
        >
          <Image
            src="/icons/nestep_main_icon.png"
            width={553}
            height={513}
            sizes="30px"
            alt=""
            className="h-auto w-7.5"
          />
          NESTEP
        </Link>
        <p className="mb-4 px-4 text-[10px] font-semibold tracking-[0.16em] text-[#64808F]">
          의료진 워크스페이스
        </p>
        <nav aria-label="의료진 메뉴" className="space-y-2">
          {links.map(({ label, href, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              aria-current={active === href ? "page" : undefined}
              className={`flex items-center gap-3 rounded-xl px-4 py-3.5 text-sm font-medium transition-colors ${active === href ? "bg-[#204653] text-[#D6F5ED]" : "text-[#8CA7B5] hover:bg-[#1B3C4B] hover:text-white"}`}
            >
              <Icon size={18} />
              {label}
              {active === href && (
                <span className="ml-auto size-1.5 rounded-full bg-[#52C6B6]" />
              )}
            </Link>
          ))}
        </nav>
        <div className="mt-9 rounded-xl border border-[#2A4957] bg-[#173746] p-4">
          <p className="text-xs font-semibold text-[#9CBBC4]">
            함께 기록하는 진료
          </p>
          <p className="mt-2 text-xs leading-6 text-[#668895]">
            산모의 일상 기록부터
            <br />
            검진 이후의 변화까지.
          </p>
          <Link
            href="/patients/connect"
            className="mt-4 inline-flex items-center gap-2 text-xs font-semibold text-[#61C5B9]"
          >
            연결 요청 확인
            <ArrowUpRight size={14} />
          </Link>
        </div>
        <div className="mt-auto border-t border-[#294755] px-3 pt-6">
          <Link href="/my" className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-[#274653] font-semibold text-[#A1C5CC]">
              {state.profile.name.slice(0, 1)}
            </span>
            <div>
              <p className="text-sm font-semibold">
                {state.profile.name} 의료진
              </p>
              <p className="mt-1 text-[11px] text-[#7894A2]">
                {state.profile.hospital}
              </p>
            </div>
          </Link>
          <button
            type="button"
            onClick={logout}
            className="mt-5 flex items-center gap-2 text-xs text-[#7894A2]"
          >
            <LogOut size={14} />
            로그아웃
          </button>
        </div>
      </aside>
      <div className="min-w-0 bg-[#F4F7F9]">
        <header className="sticky top-0 z-30 border-b border-[#E6EDF0] bg-white">
          <div className={`${workspaceContent} flex min-h-15 items-center gap-2 text-xs text-[#9BAAB3]`}>
            <span>NESTEP</span>
            <ChevronRight size={12} />
            <span>의료진 포털</span>
            <ChevronRight size={12} />
            <span className="font-medium text-[#58727F]">{title}</span>
          </div>
        </header>
        <main className={`${workspaceContent} pb-14 pt-8`}>
          {loadError && (
            <div
              role="alert"
              className="mb-6 flex items-center justify-between rounded-xl bg-red-50 p-4 text-sm text-red-700"
            >
              <span>{loadError}</span>
              <button
                type="button"
                onClick={refreshConnections}
                className="underline"
              >
                다시 시도
              </button>
            </div>
          )}
          {loading && (
            <p role="status" className="mb-5 text-sm text-[#8297A2]">
              담당 산모 정보를 불러오고 있습니다.
            </p>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
