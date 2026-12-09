export const ADULT_ACCESS_KEY = "uln_age_confirmation_v1";
export const ADULT_ACCESS_VALUE = "18-or-over";
const UNDER_18_VALUE = "under-18";

export type AdultAccessChoice = "unconfirmed" | "adult" | "under18";
type ChoiceStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function parseChoice(value: string | null): AdultAccessChoice {
  if (value === ADULT_ACCESS_VALUE) return "adult";
  if (value === UNDER_18_VALUE) return "under18";
  return "unconfirmed";
}

/** Local self-confirmation only: no birth date, identity check or server record. */
export function createAdultAccessStore(getStorage: () => ChoiceStorage | undefined) {
  let sessionChoice: AdultAccessChoice | undefined;

  function getChoice(): AdultAccessChoice {
    if (sessionChoice !== undefined) return sessionChoice;
    try { return parseChoice(getStorage()?.getItem(ADULT_ACCESS_KEY) ?? null); }
    catch { return "unconfirmed"; }
  }

  function choose(choice: Exclude<AdultAccessChoice, "unconfirmed">): boolean {
    // Keep an explicit choice usable for this page visit if browser storage is blocked.
    sessionChoice = choice;
    try {
      const storage = getStorage();
      if (!storage) return false;
      storage.setItem(ADULT_ACCESS_KEY, choice === "adult" ? ADULT_ACCESS_VALUE : UNDER_18_VALUE);
      sessionChoice = undefined;
      return true;
    } catch {
      // Do not leave an older affirmative choice behind if this write was denied.
      try { getStorage()?.removeItem(ADULT_ACCESS_KEY); } catch { /* browser denied storage */ }
      return false;
    }
  }

  function reset(): boolean {
    sessionChoice = "unconfirmed";
    try {
      const storage = getStorage();
      if (!storage) return false;
      storage.removeItem(ADULT_ACCESS_KEY);
      sessionChoice = undefined;
      return true;
    } catch { return false; }
  }

  function refresh(): AdultAccessChoice {
    sessionChoice = undefined;
    return getChoice();
  }

  return { getChoice, choose, reset, refresh };
}

export const adultAccess = createAdultAccessStore(() =>
  typeof window === "undefined" ? undefined : window.localStorage,
);

export function isPublicInformationPath(pathname: string | null): boolean {
  return pathname?.replace(/\/$/, "") === "/privacy" || pathname?.replace(/\/$/, "") === "/about";
}

/** Check immediately before the request, in addition to the UI boundary. */
export function fetchAdultChat(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  if (adultAccess.getChoice() !== "adult") {
    return Promise.reject(new Error("Confirm that you are 18 or over before asking the AI."));
  }
  return fetch(input, init);
}
