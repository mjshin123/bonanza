import { useEffect, useState } from "react";
import { achievementsClient } from "../lib/achievementsClient.js";

function today() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function mapPopup(row) {
  const storagePath = row.image?.storage_path;
  return {
    id: row.id,
    title: row.title,
    content: row.content,
    imageUrl: storagePath
      ? achievementsClient.storage.from("public-assets").getPublicUrl(storagePath).data.publicUrl
      : null,
    imageCrop: row.image_crop ?? null,
    buttonLabel: row.button_label?.trim() || "확인",
  };
}

// 백엔드 연결 전 확인용 예시. 주소에 ?noticePopupDemo=image 또는 =text 를 붙이면 표시된다.
const DEMO_POPUPS = {
  image: {
    id: "demo-image",
    title: "연말 서비스 점검 안내",
    content: "12월 28일(일) 새벽 2시부터 4시까지 서비스 점검이 진행됩니다.\n점검 시간 동안에는 일부 서비스 이용이 제한될 수 있으니 양해 부탁드립니다.",
    imageUrl: "/images/notice-popup-sample.png",
    imageCrop: null,
    buttonLabel: "확인",
  },
  text: {
    id: "demo-text",
    title: "개인정보 처리방침 개정 안내",
    content: "2026년 12월 15일부터 개정된 개인정보 처리방침이 시행됩니다.\n자세한 내용은 하단의 개인정보 처리방침에서 확인하실 수 있습니다.",
    imageUrl: null,
    imageCrop: null,
    buttonLabel: "확인했습니다",
  },
};

function getDemoPopup() {
  const key = new URLSearchParams(window.location.search).get("noticePopupDemo");
  return DEMO_POPUPS[key] ?? null;
}

// 어드민에서 노출 중이고 오늘이 노출 기간 안인 공지 팝업을 오래된 순으로 가져온다.
export function useNoticePopups() {
  const [popups, setPopups] = useState([]);

  useEffect(() => {
    const demo = getDemoPopup();
    if (demo) {
      setPopups([demo]);
      return undefined;
    }
    if (!achievementsClient) return undefined;
    let active = true;
    const date = today();
    achievementsClient
      .from("notice_popups")
      .select("id,title,content,button_label,image_crop,starts_on,ends_on,image:files(storage_path)")
      .eq("is_visible", true)
      .lte("starts_on", date)
      .gte("ends_on", date)
      .order("created_at", { ascending: true })
      .then(({ data, error }) => {
        if (!active || error || !data?.length) return;
        setPopups(data.map(mapPopup));
      });
    return () => { active = false; };
  }, []);

  return popups;
}
