/**
 * FROZEN CONTRACT — DO NOT EDIT DURING WAVE 1.
 * Shared across Worker 1 (engine), Worker 2 (map), Worker 3 (planner/verdict), Worker 4 (share/deploy).
 */

export type Locale = "th" | "en";

export type LineId =
  | "SUKHUMVIT"
  | "SILOM"
  | "GOLD"
  | "BLUE"
  | "PURPLE"
  | "YELLOW"
  | "PINK"
  | "PINK_MT"
  | "DARKRED"
  | "LIGHTRED"
  | "ARL";

export type ColorGroup =
  | "green"
  | "gold"
  | "blue"
  | "purple"
  | "yellow"
  | "pink"
  | "red"
  | "arl";

export type OperatorId =
  | "BTSC"
  | "BTSC_GOLD"
  | "BEM"
  | "EBM"
  | "NBM"
  | "SRTET"
  | "AERA1";

export type TransferType = "PAID" | "PAID_MULTI" | "SKYWALK" | "EXIT";

export interface LineInfo {
  id: LineId;
  nameTh: string;
  nameEn: string;
  colorName: string;
  colorHex: string;
  colorGroup: ColorGroup;
  operator: OperatorId;
  owner: string;
  mode: string;
  avgSpeedKmh: number;
  dwellSec: number;
  isPurpleOrRed: boolean;
}

export interface StationInfo {
  id: string;
  nameTh: string;
  nameEn: string;
  lat: number;
  lon: number;
  lines: LineId[];
  mapX: number;
  mapY: number;
  labelSide: "left" | "right";
  interchange: boolean;
}

export interface RailEdge {
  fromId: string;
  toId: string;
  lineId: LineId;
  distM: number;
  travelSec: number;
}

export interface TransferEdge {
  fromId: string;
  toId: string;
  transferType: TransferType;
  walkSec: number;
  exitRequired: boolean;
  isOfficial17Interchange: boolean;
  interchangeGroupId: string | null;
}

export interface NetworkMeta {
  source: string;
  lineCount: number;
  colorGroupCount: number;
  stationCount: number;
  edgeCount: number;
  transferCount: number;
  officialInterchangeCount: number;
}

export interface NetworkData {
  meta: NetworkMeta;
  lines: LineInfo[];
  stations: StationInfo[];
  edges: RailEdge[];
  transfers: TransferEdge[];
}

// ============================================================================
// Commuter Profile & Policy Types
// ============================================================================

export type PassengerType =
  | "general"
  | "student"
  | "senior"
  | "child_under_7"
  | "disabled";

export type SchemeId = "normal" | "cap_17_45" | "flat_40_day";

export type CardType =
  | "emv_credit_debit"
  | "mangmoom_emv"
  | "mrt_emv"
  | "rabbit_legacy"
  | "cash_token";

export interface TripPattern {
  id: string;
  label?: string;
  originId: string;
  destinationId: string;
  roundTrip: boolean;
  daysPerWeek: number; // 1..7
  viaTransferBreakOver30Min?: boolean;
  selectedRouteIndex?: number;
}

export interface CommuterProfile {
  passengerType: PassengerType;
  cardType: CardType;
  trips: TripPattern[];
}

export interface PresetProfile {
  id: string;
  nameTh: string;
  nameEn: string;
  subtitleTh: string;
  subtitleEn: string;
  expectedBestHint: SchemeId;
  profile: CommuterProfile;
}

// ============================================================================
// Routing & Fare Engine Output Types
// ============================================================================

export interface RouteLeg {
  lineId: LineId;
  operator: OperatorId;
  colorGroup: ColorGroup;
  stationIds: string[];
  stops: number;
  durationSec: number;
  normalFareThb: number;
  isPurpleOrRed: boolean;
}

export interface TransferStep {
  fromStationId: string;
  toStationId: string;
  fromLineId: LineId;
  toLineId: LineId;
  transferType: TransferType;
  walkSec: number;
  exitRequired: boolean;
  isOfficial17Interchange: boolean;
  interchangeGroupId: string | null;
}

export type RuleCheckCode =
  | "EMV_REQUIRED"
  | "RABBIT_NOT_ELIGIBLE"
  | "TIME_30MIN"
  | "TIME_3HR"
  | "PURPLE_RED_ONLY"
  | "OUTSIDE_PURPLE_RED_FULL_PRICE"
  | "CASHBACK_T_PLUS_3"
  | "OFFICIAL_17_INTERCHANGE"
  | "NON_OFFICIAL_TRANSFER"
  | "ONE_SWITCH_PER_YEAR"
  | "SPECIAL_CONCESSION"
  | "SAME_ORIGIN_DESTINATION";

export interface RuleCheckItem {
  code: RuleCheckCode;
  severity: "info" | "warn" | "blocker";
  titleTh: string;
  titleEn: string;
  detailTh: string;
  detailEn: string;
}

export interface ComputedRoute {
  id: string;
  strategy: "fastest" | "fewest_transfers" | "lowest_normal_fare";
  stationPath: string[];
  legs: RouteLeg[];
  transfers: TransferStep[];
  totalStops: number;
  totalDurationMin: number;
  exceeds3Hours: boolean;
  allTransfersOfficial17OrPaid: boolean;
  isPurePurpleOrRed: boolean;
  hasPurpleOrRedSegment: boolean;
  normalFareOneWayThb: number;
  cap17To45OneWayThb: number;
  flat40DayNonEligibleExtraOneWayThb: number;
  flat40DayPurpleRedNormalOneWayThb: number;
}

export interface TripComparisonBreakdown {
  tripId: string;
  label: string;
  originId: string;
  destinationId: string;
  roundTrip: boolean;
  daysPerWeek: number;
  routes: ComputedRoute[];
  selectedRoute: ComputedRoute | null;
  oneWayNormalThb: number;
  oneWayCap17To45Thb: number;
  oneWayFlat40ExtraThb: number;
  dailyNormalThb: number;
  dailyCap17To45Thb: number;
  dailyFlat40DayThb: number;
  monthlyNormalThb: number;
  monthlyCap17To45Thb: number;
  monthlyFlat40DayThb: number;
  warnings: RuleCheckItem[];
}

export interface SchemeCostSummary {
  schemeId: SchemeId;
  nameTh: string;
  nameEn: string;
  eligible: boolean;
  dailyAvgThb: number;
  weeklyThb: number;
  monthlyThb: number;
  yearlyThb: number;
  upfrontEmvMonthlyThb: number;
  cashbackMonthlyThb: number;
  savingsVsNormalMonthlyThb: number;
  savingsVsNormalYearlyThb: number;
}

export interface RecommendationVerdict {
  recommendedScheme: SchemeId;
  runnerUpScheme: SchemeId;
  confidence: "clear" | "close" | "tie" | "concession_wins";
  headlineTh: string;
  headlineEn: string;
  reasonTh: string;
  reasonEn: string;
  breakevenNoteTh: string;
  breakevenNoteEn: string;
  monthlySavingsVsSecondBestThb: number;
  yearlySavingsVsSecondBestThb: number;
  monthlySavingsVsNormalThb: number;
  yearlySavingsVsNormalThb: number;
  emvReady: boolean;
  schemes: Record<SchemeId, SchemeCostSummary>;
  tripBreakdowns: TripComparisonBreakdown[];
  ruleChecks: RuleCheckItem[];
}

export interface RouteOptions {
  maxAlternatives?: number;
}

export interface OperatorFareSummary {
  operator: OperatorId;
  nameTh: string;
  nameEn: string;
  linesTh: string;
  minFareThb: number;
  maxFareThb: number;
  noteTh: string;
  noteEn: string;
}

// ============================================================================
// Shared UI & Store Contracts
// ============================================================================

export type HighlightedZone = "all" | "cap_17_45" | "flat_40_day";
export type LayoutMode = "schematic" | "geographic";

export interface AdvisorMapProps {
  network: NetworkData;
  activeRoute: ComputedRoute | null;
  selectedOriginId: string | null;
  selectedDestinationId: string | null;
  highlightedZone: HighlightedZone;
  onHighlightedZoneChange?: (zone: HighlightedZone) => void;
  layoutMode: LayoutMode;
  onLayoutModeChange?: (mode: LayoutMode) => void;
  pickTarget?: "origin" | "destination" | null;
  onPickStation?: (stationId: string, field?: "origin" | "destination") => void;
  locale: Locale;
}

export interface StationComboboxProps {
  id?: string;
  label: string;
  value: string;
  stations: StationInfo[];
  lines: LineInfo[];
  onChange: (stationId: string) => void;
  onRequestMapPick?: () => void;
  isPickingOnMap?: boolean;
  excludeStationId?: string;
  placeholder?: string;
  locale: Locale;
}

export interface SharePayloadV1 {
  v: 1;
  locale: Locale;
  profile: CommuterProfile;
}

export interface ShareBarProps {
  profile: CommuterProfile;
  verdict: RecommendationVerdict;
  network: NetworkData;
  locale: Locale;
  onOpenCardModal: () => void;
}

export interface ShareModalProps {
  open: boolean;
  onClose: () => void;
  profile: CommuterProfile;
  verdict: RecommendationVerdict;
  network: NetworkData;
  locale: Locale;
}

export interface AdvisorState {
  locale: Locale;
  profile: CommuterProfile;
  verdict: RecommendationVerdict;
  highlightedZone: HighlightedZone;
  layoutMode: LayoutMode;
  mapPickTarget: { tripId: string; field: "origin" | "destination" } | null;
  activeTripId: string;
  faqOpen: boolean;
  shareModalOpen: boolean;

  setLocale: (locale: Locale) => void;
  applyPreset: (presetId: string) => void;
  loadProfile: (profile: CommuterProfile, locale?: Locale) => void;
  setPassengerType: (passengerType: PassengerType) => void;
  setCardType: (cardType: CardType) => void;
  setActiveTripId: (tripId: string) => void;
  addTrip: () => void;
  updateTrip: (tripId: string, patch: Partial<TripPattern>) => void;
  removeTrip: (tripId: string) => void;
  duplicateTrip: (tripId: string) => void;
  swapTripStations: (tripId: string) => void;
  selectRouteForTrip: (tripId: string, routeIndex: number) => void;
  setHighlightedZone: (zone: HighlightedZone) => void;
  setLayoutMode: (mode: LayoutMode) => void;
  setMapPickTarget: (target: { tripId: string; field: "origin" | "destination" } | null) => void;
  pickStationFromMap: (stationId: string) => void;
  setFaqOpen: (open: boolean) => void;
  setShareModalOpen: (open: boolean) => void;
  resetToDefault: () => void;
}
