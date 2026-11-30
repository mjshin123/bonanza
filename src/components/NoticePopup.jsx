import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { useNoticePopups } from "../hooks/useNoticePopups.js";

const DISMISSED_KEY = "noticePopupDismissed"; // 이번 방문 동안 닫은 팝업 (sessionStorage)
const HIDE_UNTIL_KEY = "noticePopupHideUntil"; // { [id]: ISO timestamp } — 해당 시각까지 숨김 (localStorage)
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

function readIds(storage, key) {
  try {
    return JSON.parse(storage.getItem(key) ?? "[]");
  } catch {
    return [];
  }
}

function writeIds(storage, key, ids) {
  try {
    storage.setItem(key, JSON.stringify(ids));
  } catch { /* 저장 불가 환경에서는 이번 방문 동안만 닫힌 상태를 유지한다. */ }
}

/** localStorage의 hideUntil 맵에서 아직 유효한(현재 시각 이전이 아닌) id 목록을 반환한다. */
function readHiddenIds() {
  try {
    const map = JSON.parse(localStorage.getItem(HIDE_UNTIL_KEY) ?? "{}");
    const now = Date.now();
    return Object.entries(map)
      .filter(([, until]) => now < until)
      .map(([id]) => id);
  } catch {
    return [];
  }
}

function writeHideUntil(id, untilMs) {
  try {
    const map = JSON.parse(localStorage.getItem(HIDE_UNTIL_KEY) ?? "{}");
    map[id] = untilMs;
    localStorage.setItem(HIDE_UNTIL_KEY, JSON.stringify(map));
  } catch { /* 저장 불가 */ }
}

// 이미지 박스는 400:250. 저장된 crop(원본 대비 0~1 비율)이 있으면 해당 영역만 보여준다.
function PopupImage({ src, crop }) {
  const imgStyle = crop
    ? {
        position: "absolute",
        width: `${100 / crop.width}%`,
        height: `${100 / crop.height}%`,
        left: `${(-crop.x / crop.width) * 100}%`,
        top: `${(-crop.y / crop.height) * 100}%`,
        maxWidth: "none",
      }
    : { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" };
  return (
    <div style={{ position: "relative", width: "100%", aspectRatio: "400 / 250", overflow: "hidden", background: "var(--grey-100)" }}>
      <img src={src} alt="" style={imgStyle} />
    </div>
  );
}

// 메인 화면 공지 팝업. 이미지가 있으면 위에 이미지, 없으면 텍스트만 있는 작은 모달로 표시한다.
export default function NoticePopup() {
  const popups = useNoticePopups();
  const [dismissed, setDismissed] = useState(() => [
    ...readIds(sessionStorage, DISMISSED_KEY),
    ...readHiddenIds(),
  ]);
  const [hideToday, setHideToday] = useState(false);
  const popup = popups.find((item) => !dismissed.includes(item.id));

  function close() {
    const next = [...dismissed, popup.id];
    setDismissed(next);
    setHideToday(false);
    if (hideToday) {
      writeHideUntil(popup.id, Date.now() + ONE_DAY_MS);
    }
    if (popup.id.startsWith("demo-")) return; // 예시는 sessionStorage 저장만 건너뜀
    writeIds(sessionStorage, DISMISSED_KEY, next);
  }

  useEffect(() => {
    if (!popup) return undefined;
    function onKeyDown(e) {
      if (e.key === "Escape") close();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [popup]);

  if (!popup) return null;

  const hasImage = Boolean(popup.imageUrl);

  return (
    <div
      onClick={close}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 220,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
        background: "rgba(10,10,10,.55)",
      }}
    >
      <div style={{ position: "relative", width: "100%", maxWidth: hasImage ? 400 : 380 }} onClick={(e) => e.stopPropagation()}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="notice-popup-title"
        style={{
          position: "relative",
          width: "100%",
          maxHeight: "calc(100vh - 120px)",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          background: "#fff",
          borderRadius: 16,
          boxShadow: "0 24px 60px rgba(0,0,0,.28)",
        }}
      >
        <button
          type="button"
          onClick={close}
          aria-label="닫기"
          style={{
            position: "absolute",
            top: 12,
            right: 12,
            zIndex: 1,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: 30,
            height: 30,
            border: "none",
            borderRadius: "50%",
            background: hasImage ? "rgba(255,255,255,.92)" : "transparent",
            color: "var(--text-strong)",
            cursor: "pointer",
          }}
        >
          <X width={18} height={18} />
        </button>

        {hasImage ? <PopupImage src={popup.imageUrl} crop={popup.imageCrop} /> : null}

        <div style={{ padding: hasImage ? "24px 24px 20px" : "32px 28px 22px", overflowY: "auto" }}>
          <h3
            id="notice-popup-title"
            style={{
              margin: 0,
              paddingRight: hasImage ? 0 : 28,
              fontWeight: 800,
              fontSize: hasImage ? 22 : 20,
              lineHeight: 1.35,
              letterSpacing: "-0.02em",
              color: "var(--text-strong)",
              wordBreak: "keep-all",
            }}
          >
            {popup.title}
          </h3>
          <p
            style={{
              margin: "12px 0 0",
              fontSize: 14,
              lineHeight: 1.7,
              color: "var(--text-muted)",
              whiteSpace: "pre-line",
              wordBreak: "keep-all",
            }}
          >
            {popup.content}
          </p>
          <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 22 }}>
            {popup.linkUrl ? (
              <a
                href={popup.linkUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={close}
                className="inline-block rounded-[6px] bg-[var(--primary)] px-4 py-[9px] text-[15px] font-semibold text-white no-underline transition-colors hover:bg-[#1233b0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
              >
                {popup.buttonLabel}
              </a>
            ) : (
              <button
                type="button"
                onClick={close}
                className="rounded-[6px] bg-[var(--primary)] px-4 py-[9px] text-[15px] font-semibold text-white transition-colors hover:bg-[#1233b0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
              >
                {popup.buttonLabel}
              </button>
            )}
          </div>
        </div>
      </div>
      <label
        style={{
          position: "absolute",
          top: "calc(100% + 16px)",
          left: "50%",
          transform: "translateX(-50%)",
          display: "flex",
          alignItems: "center",
          gap: 8,
          whiteSpace: "nowrap",
          fontSize: 13,
          color: "rgba(255,255,255,.85)",
          cursor: "pointer",
          userSelect: "none",
        }}
      >
        <input
          type="checkbox"
          checked={hideToday}
          onChange={(e) => setHideToday(e.target.checked)}
          style={{ position: "absolute", opacity: 0, width: 0, height: 0, pointerEvents: "none" }}
        />
        {/* 커스텀 체크박스 */}
        <span
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: 18,
            height: 18,
            flexShrink: 0,
            borderRadius: 4,
            border: hideToday ? "none" : "1.5px solid rgba(255,255,255,.6)",
            background: hideToday ? "var(--primary)" : "transparent",
            transition: "background .15s, border .15s",
          }}
        >
          {hideToday && (
            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path stroke="none" d="M0 0h24v24H0z" fill="none" />
              <path d="M5 12l5 5l10 -10" />
            </svg>
          )}
        </span>
        오늘 하루 보지 않기
      </label>
      </div>
    </div>
  );
}
