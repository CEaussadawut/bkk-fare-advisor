import { useCallback, useEffect, useRef, useState } from "react";
import type { ShareBarProps, ShareModalProps } from "../../contracts/types";
import { buildShareSummaryText, buildShareUrl, cardToBlob, renderVerdictCardCanvas } from "../../share";
import type { CardFormat } from "../../share";
import "./share.css";

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through */
  }
  return false;
}

export function ShareBar({ profile, verdict, network, locale, onOpenCardModal }: ShareBarProps) {
  const th = locale === "th";
  const [status, setStatus] = useState("");
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  const copy = useCallback(
    async (text: string, okMsg: string) => {
      const ok = await copyText(text);
      setStatus(ok ? okMsg : th ? "คัดลอกไม่สำเร็จ ลองกดค้างที่ข้อความเพื่อคัดลอก" : "Copy failed. Please copy manually.");
    },
    [th],
  );

  const quickShare = async () => {
    try {
      await navigator.share({
        title: th ? "ผลเทียบสิทธิรถไฟฟ้า 2570" : "2027 Rail Subsidy Comparison",
        text: buildShareSummaryText(profile, verdict, network, locale),
        url: buildShareUrl(profile, locale),
      });
    } catch {
      /* user cancelled */
    }
  };

  return (
    <div className="share-bar">
      <button type="button" className="advisor-btn advisor-btn-primary share-btn" onClick={onOpenCardModal}>
        {th ? "สร้างรูปสรุปส่ง LINE / เฟซบุ๊ก" : "Create summary image for LINE / Facebook"}
      </button>
      <button
        type="button"
        className="advisor-btn share-btn"
        onClick={() => copy(buildShareUrl(profile, locale), th ? "คัดลอกลิงก์แล้ว" : "Link copied")}
      >
        {th ? "คัดลอกลิงก์" : "Copy link"}
      </button>
      <button
        type="button"
        className="advisor-btn share-btn share-bar__subtle"
        onClick={() =>
          copy(buildShareSummaryText(profile, verdict, network, locale), th ? "คัดลอกข้อความสรุปแล้ว" : "Summary copied")
        }
      >
        {th ? "คัดลอกข้อความสรุป" : "Copy summary text"}
      </button>
      {canShare && (
        <button type="button" className="advisor-btn share-btn" onClick={quickShare}>
          {th ? "แชร์ด่วน" : "Quick share"}
        </button>
      )}
      <p className="share-bar__toast" aria-live="polite">
        {status}
      </p>
    </div>
  );
}

export function ShareCardModal({ open, onClose, profile, verdict, network, locale }: ShareModalProps) {
  const th = locale === "th";
  const dialogRef = useRef<HTMLDialogElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [format, setFormat] = useState<CardFormat>("portrait");
  const [status, setStatus] = useState("");

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (open && !d.open) {
      if (typeof d.showModal === "function") d.showModal();
      else d.setAttribute("open", "");
    } else if (!open && d.open) {
      if (typeof d.close === "function") d.close();
      else d.removeAttribute("open");
    }
  }, [open]);

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    renderVerdictCardCanvas(canvasRef.current, { profile, verdict, network, locale, format });
  }, [open, profile, verdict, network, locale, format]);

  // Light dismiss: click on the backdrop (the dialog element itself).
  const onDialogClick = (e: React.MouseEvent<HTMLDialogElement>) => {
    if (e.target === e.currentTarget) onClose();
  };

  const getBlob = async () => (canvasRef.current ? cardToBlob(canvasRef.current) : null);

  const save = async () => {
    const blob = await getBlob();
    if (!blob) {
      setStatus(th ? "บันทึกรูปไม่สำเร็จ ลองกดค้างที่รูปเพื่อบันทึก" : "Could not save. Try long-pressing the image.");
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "bkk-rail-subsidy-" + format + ".png";
    a.click();
    URL.revokeObjectURL(url);
    setStatus(th ? "บันทึกรูปแล้ว" : "Image saved");
  };

  const shareFile = async () => {
    const blob = await getBlob();
    if (!blob) return;
    const file = new File([blob], "bkk-rail-subsidy.png", { type: "image/png" });
    try {
      await navigator.share({
        files: [file],
        title: th ? "ผลเทียบสิทธิรถไฟฟ้า 2570" : "2027 Rail Subsidy Comparison",
        text: buildShareSummaryText(profile, verdict, network, locale),
      });
    } catch {
      /* cancelled */
    }
  };

  const canShareFiles =
    typeof navigator !== "undefined" &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [new File([""], "x.png", { type: "image/png" })] });

  return (
    <dialog
      ref={dialogRef}
      className="share-modal"
      aria-label={th ? "รูปสรุปผลสำหรับส่งต่อ" : "Shareable summary image"}
      onClose={onClose}
      onClick={onDialogClick}
    >
      <div className="share-modal__body">
        <div className="share-modal__head">
          <h2 className="share-modal__title">{th ? "รูปสรุปผลสำหรับส่งต่อ" : "Summary image"}</h2>
          <button type="button" className="advisor-btn share-btn" onClick={onClose}>
            {th ? "ปิด" : "Close"}
          </button>
        </div>
        <div className="share-modal__tabs">
          <button
            type="button"
            className="advisor-btn share-btn"
            aria-pressed={format === "portrait"}
            onClick={() => setFormat("portrait")}
          >
            {th ? "รูปแนวตั้ง (ส่ง LINE / IG)" : "Portrait (LINE / IG)"}
          </button>
          <button
            type="button"
            className="advisor-btn share-btn"
            aria-pressed={format === "landscape"}
            onClick={() => setFormat("landscape")}
          >
            {th ? "รูปแนวนอน (ส่ง Facebook / X)" : "Landscape (Facebook / X)"}
          </button>
        </div>
        <canvas
          ref={canvasRef}
          className="share-modal__canvas"
          data-format={format}
          role="img"
          aria-label={th ? "ตัวอย่างรูปสรุปผล" : "Summary image preview"}
        />
        <div className="share-modal__actions">
          <button type="button" className="advisor-btn advisor-btn-primary share-btn" onClick={save}>
            {th ? "บันทึกรูปภาพ" : "Save image"}
          </button>
          {canShareFiles && (
            <button type="button" className="advisor-btn share-btn" onClick={shareFile}>
              {th ? "ส่งรูปให้เพื่อน" : "Send to a friend"}
            </button>
          )}
        </div>
        <p aria-live="polite" className="share-bar__toast">
          {status}
        </p>
      </div>
    </dialog>
  );
}
