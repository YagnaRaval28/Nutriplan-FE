"use client";

import { AppProgressBar as ProgressBar } from "next-nprogress-bar";

/**
 * Thin green progress bar shown at the top of the page during route transitions.
 * Gives instant visual feedback when the user clicks a link.
 */
export function NavigationProgress() {
  return (
    <ProgressBar
      height="3px"
      color="#22c55e"
      options={{ showSpinner: false, trickleSpeed: 200 }}
      shallowRouting
    />
  );
}
