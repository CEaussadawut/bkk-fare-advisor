/**
 * Fare engine barrel (Worker 1). Public API consumed by state, UI and share layers.
 */

import { POLICY_2570 } from "../contracts/defaults";

export { NETWORK } from "./network";
export { findRoutes } from "./router";
export { evaluateRoute, evaluateProfile, getNormalFareTableSummary } from "./policy";

export function getPolicyInfo() {
  return POLICY_2570;
}
