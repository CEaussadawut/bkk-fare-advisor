import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ShareBarProps, ShareModalProps } from "../../contracts/types";
import {
  buildLineShareUrl,
  buildShareSummaryText,
  buildShareUrl,
  cardToBlob,
  renderVerdictCardCanvas,
  waitForCardFonts,
} from "../../share";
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

function copyFailedMsg(th: boolean): string {
  return th ? "คัดลอกไม่สำเร็จ ลองกดค้างที่ข้อความเพื่อคัดลอก" : "Copy failed. Please copy manually.";
}

/** Simple chat-bubble glyph (decorative; not a brand logo). */
function ChatIcon() {
  return (
    <svg className="share-line__icon" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
      <path
        fill="currentColor"
        d="M12 3C6.48 3 2 6.58 2 11c0 3.95 3.55 7.24 8.35 7.9.33.07.77.22.88.5.1.26.07.66.03.92l-.14.85c-.04.26-.2 1 .88.55 1.08-.46 5.82-3.43 7.94-5.87C21.4 14.25 22 12.7 22 11c0-4.42-4.48-8-10-8Z"
      />
    </svg>
  );
}

function LineShareLink({ href, th }: { href: string; th: boolean }) {
  return (
    <a className="advisor-btn share-btn share-line" href={href} target="_blank" rel="noreferrer">
      <ChatIcon />
      <span>{th ? "แชร์เข้า LINE" : "Share to LINE"}</span>
    </a>
  );
}

export function ShareBar({ profile, verdict, network, locale, onOpenCardModal }: ShareBarProps) {
  const th = locale === "th";
  const [status, setStatus] = useState("");
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";
  const shareUrl = useMemo(() => buildShareUrl(profile, locale), [profile, locale]);

  const copy = useCallback(
    async (text: string, okMsg: string) => {
      const ok = await copyText(text);
      setStatus(ok ? okMsg : copyFailedMsg(th));
    },
    [th],
  );

  const quickShare = async () => {
    try {
      await navigator.share({
        title: th ? "ผลเทียบสิทธิรถไฟฟ้า 2570" : "2027 Rail Subsidy Comparison",
        text: buildShareSummaryText(profile, verdict, network, locale),
        url: shareUrl,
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
      <LineShareLink href={buildLineShareUrl(shareUrl)} th={th} />
      <button
        type="button"
        className="advisor-btn share-btn"
        onClick={() => copy(shareUrl, th ? "คัดลอกลิงก์แล้ว" : "Link copied")}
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
  const summaryText = useMemo(
    () => buildShareSummaryText(profile, verdict, network, locale),
    [profile, verdict, network, locale],
  );
  const lineHref = useMemo(() => buildLineShareUrl(buildShareUrl(profile, locale)), [profile, locale]);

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
    if (!open) return;
    let cancelled = false;
    const draw = () => {
      if (!cancelled && canvasRef.current) {
        renderVerdictCardCanvas(canvasRef.current, { profile, verdict, network, locale, format });
      }
    };
    draw();
    // Thai web fonts may still be downloading on first open: redraw once they are ready
    // so the saved PNG uses IBM Plex Sans Thai / Noto Sans Thai instead of a fallback face.
    void waitForCardFonts().then((ready) => {
      if (ready) draw();
    });
    return () => {
      cancelled = true;
    };
  }, [open, profile, verdict, network, locale, format]);

  // Clear stale status messages when the dialog is reopened.
  useEffect(() => {
    if (open) setStatus("");
  }, [open]);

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
    document.body.appendChild(a);
    a.click();
    a.remove();
    // Some browsers start the download asynchronously; revoke a moment later.
    setTimeout(() => URL.revokeObjectURL(url), 4000);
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
        text: summaryText,
      });
    } catch {
      /* cancelled */
    }
  };

  const copySummary = async () => {
    const ok = await copyText(summaryText);
    setStatus(ok ? (th ? "คัดลอกข้อความแล้ว วางในแชตได้เลย" : "Text copied. Paste it into your chat.") : copyFailedMsg(th));
  };

  const canShareFiles = useMemo(() => {
    try {
      return (
        typeof navigator !== "undefined" &&
        typeof navigator.canShare === "function" &&
        typeof File === "function" &&
        navigator.canShare({ files: [new File([""], "x.png", { type: "image/png" })] })
      );
    } catch {
      return false;
    }
  }, []);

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
          <LineShareLink href={lineHref} th={th} />
        </div>
        <details className="share-preview">
          <summary className="share-preview__summary">
            {th ? "ดูข้อความที่จะส่งให้เพื่อน" : "Preview the message text"}
          </summary>
          <div className="share-preview__content">
            <p className="share-preview__hint">
              {th
                ? "กดคัดลอกแล้ววางในแชต LINE หรือโพสต์เฟซบุ๊กได้เลย"
                : "Copy and paste it into LINE or a Facebook post."}
            </p>
            <pre className="share-preview__text" data-testid="share-summary-preview">
              {summaryText}
            </pre>
            <button type="button" className="advisor-btn share-btn share-preview__copy" onClick={copySummary}>
              {th ? "คัดลอกข้อความ" : "Copy text"}
            </button>
          </div>
        </details>
        <p aria-live="polite" className="share-bar__toast">
          {status}
        </p>
      </div>
    </dialog>
  );
}
