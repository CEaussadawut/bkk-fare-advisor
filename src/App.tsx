import { useEffect } from "react";
import { POLICY_2570 } from "./contracts/defaults";
import { NETWORK } from "./engine";
import { AdvisorMap } from "./components/map";
import { PlannerPanel, PresetBar } from "./components/planner";
import { ShareBar, ShareCardModal } from "./components/share";
import { PolicyChecklist, PolicyFaqDialog, VerdictDashboard } from "./components/verdict";
import { decodeProfileFromParam } from "./share";
import { useAdvisorStore } from "./state/store";

export function App() {
  const locale = useAdvisorStore((s) => s.locale);
  const setLocale = useAdvisorStore((s) => s.setLocale);
  const profile = useAdvisorStore((s) => s.profile);
  const verdict = useAdvisorStore((s) => s.verdict);
  const highlightedZone = useAdvisorStore((s) => s.highlightedZone);
  const setHighlightedZone = useAdvisorStore((s) => s.setHighlightedZone);
  const layoutMode = useAdvisorStore((s) => s.layoutMode);
  const setLayoutMode = useAdvisorStore((s) => s.setLayoutMode);
  const activeTripId = useAdvisorStore((s) => s.activeTripId);
  const updateTrip = useAdvisorStore((s) => s.updateTrip);
  const mapPickTarget = useAdvisorStore((s) => s.mapPickTarget);
  const setMapPickTarget = useAdvisorStore((s) => s.setMapPickTarget);
  const pickStationFromMap = useAdvisorStore((s) => s.pickStationFromMap);
  const faqOpen = useAdvisorStore((s) => s.faqOpen);
  const setFaqOpen = useAdvisorStore((s) => s.setFaqOpen);
  const shareModalOpen = useAdvisorStore((s) => s.shareModalOpen);
  const setShareModalOpen = useAdvisorStore((s) => s.setShareModalOpen);
  const loadProfile = useAdvisorStore((s) => s.loadProfile);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const decoded = decodeProfileFromParam(params.get("p"));
    if (decoded) {
      loadProfile(decoded.profile, decoded.locale);
    }
  }, [loadProfile]);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const activeTrip =
    profile.trips.find((t) => t.id === activeTripId) ?? profile.trips[0] ?? null;
  const activeBreakdown =
    verdict.tripBreakdowns.find((b) => b.tripId === activeTrip?.id) ??
    verdict.tripBreakdowns[0] ??
    null;

  return (
    <div className="advisor-shell">
      <a href="#main-content" className="skip-link visually-hidden">
        {locale === "th" ? "ข้ามไปยังเนื้อหาหลัก" : "Skip to main content"}
      </a>

      <header className="advisor-header">
        <div className="advisor-brand">
          <h1>
            {locale === "th"
              ? "เทียบค่ารถไฟฟ้า 17–45 บาท vs 40 บาทตลอดวัน"
              : "Bangkok Rail Subsidy Advisor: 17–45฿ vs 40฿/Day"}
          </h1>
          <p>
            {locale === "th"
              ? `เช็กเส้นทางประจำก่อนกดรับสิทธิบนแอปฯ เป๋าตัง (เริ่ม ${POLICY_2570.registrationOpenLabelTh})`
              : `Pao Tang registration opens ${POLICY_2570.registrationOpenLabelEn} · Active ${POLICY_2570.effectivePeriodLabelEn}`}
          </p>
        </div>

        <div className="advisor-header-actions">
          <button
            type="button"
            className="advisor-btn"
            onClick={() => setFaqOpen(true)}
          >
            {locale === "th" ? "กติกา & คำถามยอดฮิต" : "Policy & FAQ"}
          </button>
          <button
            type="button"
            className="advisor-btn"
            onClick={() => setLocale(locale === "th" ? "en" : "th")}
            aria-label={locale === "th" ? "Switch to English" : "สลับเป็นภาษาไทย"}
          >
            {locale === "th" ? "EN" : "ภาษาไทย"}
          </button>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="advisor-main">
        <PresetBar />

        <div className="advisor-workspace">
          <div className="advisor-left-col">
            <PlannerPanel />
            <PolicyChecklist />
          </div>

          <div className="advisor-right-col">
            <VerdictDashboard />
            <ShareBar
              profile={profile}
              verdict={verdict}
              network={NETWORK}
              locale={locale}
              onOpenCardModal={() => setShareModalOpen(true)}
            />
            <AdvisorMap
              network={NETWORK}
              activeRoute={activeBreakdown?.selectedRoute ?? null}
              selectedOriginId={activeTrip?.originId ?? null}
              selectedDestinationId={activeTrip?.destinationId ?? null}
              highlightedZone={highlightedZone}
              onHighlightedZoneChange={setHighlightedZone}
              layoutMode={layoutMode}
              onLayoutModeChange={setLayoutMode}
              pickTarget={mapPickTarget?.field ?? null}
              onPickStation={(stationId, field) => {
                if (field && activeTrip) {
                  updateTrip(
                    activeTrip.id,
                    field === "origin" ? { originId: stationId } : { destinationId: stationId },
                  );
                  setMapPickTarget(null);
                } else {
                  pickStationFromMap(stationId);
                }
              }}
              locale={locale}
            />
          </div>
        </div>
      </main>

      <footer className="advisor-footer">
        <span>
          {locale === "th"
            ? "หมายเหตุ: ใช้เพื่อวางแผนเลือกสิทธิเบื้องต้น โปรดตรวจสอบเงื่อนไขล่าสุดในแอปฯ เป๋าตังก่อนยืนยันสิทธิ"
            : "Disclaimer: Planning estimate only. Confirm latest eligibility rules inside the Pao Tang app."}
        </span>
        <a href={POLICY_2570.sourceUrl} target="_blank" rel="noreferrer">
          {locale === "th" ? POLICY_2570.sourceLabelTh : POLICY_2570.sourceLabelEn}
        </a>
      </footer>

      <PolicyFaqDialog open={faqOpen} onClose={() => setFaqOpen(false)} />
      <ShareCardModal
        open={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        profile={profile}
        verdict={verdict}
        network={NETWORK}
        locale={locale}
      />
    </div>
  );
}
