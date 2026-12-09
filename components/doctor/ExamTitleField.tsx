"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";
import { ChevronDown } from "lucide-react";
import { Field, inputClass } from "./DoctorUI";

// 질병관리청 정상임신관리 및 서울대학교병원 산전 검사 안내의 명칭을 참고했습니다.
const examTitles = [
  "정기 산전 검진",
  "임신 초기 산전 검사",
  "산전 혈액 검사",
  "산전 소변 검사",
  "태아 초음파 검사",
  "태아 목덜미 투명대 검사 (NT)",
  "태아 염색체 선별 검사",
  "비침습적 산전 선별 검사 (NIPT)",
  "태아 정밀 초음파 검사",
  "양수 검사",
  "임신성 당뇨병 선별 검사",
  "태아 성장 추적 초음파",
  "태아 안녕 검사 (NST)",
];

const normalized = (value: string) => value.toLowerCase().replace(/\s+/g, "");

function ExamTitleInput({ initialTitle, name, maxLength, id, "aria-describedby": describedBy }: {
  initialTitle: string;
  name: string;
  maxLength: number;
  id?: string;
  "aria-describedby"?: string;
}) {
  const listId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState(initialTitle);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [showAll, setShowAll] = useState(false);
  const query = normalized(title);
  const matches = showAll ? examTitles : examTitles.filter((option) =>
    normalized(option).includes(query) ||
    (option === "태아 염색체 선별 검사" && "산전기형아검사".includes(query)),
  );
  const expanded = open && matches.length > 0;

  function select(option: string) {
    setTitle(option);
    setShowAll(false);
    setOpen(false);
    setActive(-1);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return;
    if (event.key === "Escape" && open) {
      event.preventDefault();
      setOpen(false);
      setActive(-1);
    } else if (event.key === "Enter" && expanded && matches[active]) {
      event.preventDefault();
      select(matches[active]);
    } else if ((event.key === "ArrowDown" || event.key === "ArrowUp") && matches.length) {
      event.preventDefault();
      const next = event.key === "ArrowDown"
        ? (active + 1) % matches.length
        : active <= 0 ? matches.length - 1 : active - 1;
      setOpen(true);
      setActive(next);
    }
  }

  return (
    <div className="relative" onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) {
        setOpen(false);
        setShowAll(false);
        setActive(-1);
      }
    }}>
      <input
        id={id}
        ref={input}
        name={name}
        required
        maxLength={maxLength}
        placeholder="예: 정기 산전 검진"
        autoComplete="off"
        aria-describedby={describedBy}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={expanded}
        aria-controls={expanded ? listId : undefined}
        aria-activedescendant={expanded && active >= 0 ? listId + "-" + active : undefined}
        value={title}
        onFocus={() => {
          setOpen(true);
          setShowAll(true);
        }}
        onChange={(event) => {
          setTitle(event.currentTarget.value);
          setShowAll(false);
          setActive(-1);
          setOpen(true);
        }}
        onKeyDown={handleKeyDown}
        className={inputClass + " pr-10"}
      />
      <button
        type="button"
        tabIndex={-1}
        aria-label="추천 목록 열기 또는 닫기"
        className="absolute inset-y-0 right-0 grid w-10 place-items-center text-[#58727F]"
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => {
          const showSuggestions = !expanded || !showAll;
          input.current?.focus();
          setOpen(showSuggestions);
          setShowAll(showSuggestions);
          setActive(-1);
        }}
      >
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      {expanded && (
        <ul id={listId} role="listbox" aria-label="검진명 추천"
          className="absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-[#DFE8EC] bg-white p-1.5 shadow-lg">
          {matches.map((option, index) => (
            <li
              key={option}
              id={listId + "-" + index}
              role="option"
              aria-selected={index === active}
              ref={(element) => {
                if (index === active) element?.scrollIntoView({ block: "nearest" });
              }}
              className={"cursor-pointer rounded-lg px-3 py-2 text-sm " +
                (index === active ? "bg-[#E7F5F1] text-[#168B86]" : "text-[#294451] hover:bg-[#F4F8F9]")}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => select(option)}
            >
              {option}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function ExamTitleField({
  initialTitle = "",
  name = "title",
  label = "검진명 *",
  maxLength = 100,
}: {
  initialTitle?: string;
  name?: string;
  label?: string;
  maxLength?: number;
}) {
  return (
    <Field label={label} hint="추천 목록에서 고르거나 원하는 이름을 직접 입력하세요.">
      <ExamTitleInput initialTitle={initialTitle} name={name} maxLength={maxLength} />
    </Field>
  );
}
