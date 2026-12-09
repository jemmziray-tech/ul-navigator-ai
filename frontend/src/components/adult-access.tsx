"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { Button, Card } from "@/components/ui";
import { ADULT_ACCESS_KEY, adultAccess, isPublicInformationPath, type AdultAccessChoice } from "@/lib/adult-access";

type AccessContext = {
  choice: AdultAccessChoice | null;
  reset: () => void;
  message: string;
};
const AdultAccessContext = createContext<AccessContext | null>(null);

export function AdultAccessBoundary({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [choice, setChoice] = useState<AdultAccessChoice | null>(null);
  const [message, setMessage] = useState("");
  const [sessionContinue, setSessionContinue] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const publicPage = isPublicInformationPath(pathname);

  useEffect(() => {
    setChoice(adultAccess.getChoice());
    const changed = (event: StorageEvent) => {
      if (event.key !== ADULT_ACCESS_KEY && event.key !== null) return;
      setChoice(adultAccess.refresh());
      setMessage("");
      setSessionContinue(false);
    };
    window.addEventListener("storage", changed);
    return () => window.removeEventListener("storage", changed);
  }, []);

  useEffect(() => {
    if (!publicPage && choice !== null && (choice !== "adult" || sessionContinue)) heading.current?.focus();
  }, [choice, publicPage, sessionContinue]);

  function choose(next: "adult" | "under18") {
    const saved = adultAccess.choose(next);
    setChoice(next);
    setSessionContinue(next === "adult" && !saved);
    setMessage(saved ? "" : "Your browser could not save this choice. It applies to this page visit only; you may be asked again after a reload.");
  }

  function reset() {
    const cleared = adultAccess.reset();
    setChoice("unconfirmed");
    setSessionContinue(false);
    setMessage(cleared
      ? "Age confirmation reset. Your conversation identity, saved plans and shortlists have not been changed."
      : "Age confirmation reset for this page visit. Your browser could not clear its saved choice; clear this site's data before sharing the browser. Your conversation identity, plans and shortlists have not been changed by this reset.");
  }

  return <AdultAccessContext.Provider value={{ choice, reset, message }}>
    {publicPage || (choice === "adult" && !sessionContinue) ? children : (
      <main id="main" className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center px-4 py-10 sm:px-6">
        <p className="text-xs font-semibold uppercase tracking-widest text-emerald">UL Navigator AI · independent service</p>
        <Card className="mt-5 p-6 sm:p-8">
          <h1 ref={heading} tabIndex={-1} className="font-display text-3xl leading-tight focus:outline-none">
            {choice === "under18" ? "This release is for adults only" : "For adults aged 18 and over"}
          </h1>
          {choice === null ? <p className="mt-4 text-muted" role="status">Checking your local choice…</p> : choice === "under18" ? <>
            <p className="mt-4 leading-relaxed text-muted">You told us you are under 18, so you cannot use this release of UL Navigator AI. You can still read About and Privacy or visit the official University of Limerick website.</p>
            <Button className="mt-6" variant="outline" onClick={reset}>Change my answer</Button>
          </> : <>
            <p className="mt-4 leading-relaxed text-muted">Before using UL Navigator AI, please confirm that you are 18 or over. This is your own confirmation, not age verification. We do not ask for your birth date or identity documents.</p>
            {sessionContinue ? <Button className="mt-6" onClick={() => setSessionContinue(false)}>Continue for this visit</Button> : <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Button onClick={() => choose("adult")}>I am 18 or over</Button>
              <Button variant="outline" onClick={() => choose("under18")}>I am under 18</Button>
            </div>}
          </>}
          {message ? <p className="mt-4 text-sm leading-relaxed text-muted" role="status">{message}</p> : null}
          <p className="mt-5 text-sm leading-relaxed text-muted">Your choice is saved only in this browser when storage is available. You can reset it on the Privacy page. AI questions are sent only after you confirm.</p>
          <noscript><p className="mt-4 text-sm">JavaScript is required to confirm your choice and use the app. About and Privacy remain available below.</p></noscript>
        </Card>
        <nav aria-label="Information available without age confirmation" className="mt-6 flex flex-wrap gap-x-6 gap-y-3 text-sm">
          <Link href="/about" className="text-emerald underline underline-offset-4">About</Link>
          <Link href="/privacy" className="text-emerald underline underline-offset-4">Privacy</Link>
          <a href="https://www.ul.ie/" className="text-emerald underline underline-offset-4">Official UL website</a>
        </nav>
      </main>
    )}
  </AdultAccessContext.Provider>;
}

export function AgeConfirmationSettings() {
  const access = useContext(AdultAccessContext);
  if (!access) return null;
  const state = access.choice === "adult" ? "You have confirmed that you are 18 or over."
    : access.choice === "under18" ? "You selected under 18. App access is blocked."
      : access.choice === null ? "Checking the choice saved in this browser…" : "No adult confirmation is active.";
  return <div className="mt-4">
    <p className="text-sm text-muted">{state}</p>
    <Button className="mt-3" variant="outline" onClick={access.reset} disabled={access.choice === null}>Reset age confirmation</Button>
    {access.message ? <p className="mt-3 text-sm leading-relaxed text-muted" role="status">{access.message}</p> : null}
  </div>;
}
