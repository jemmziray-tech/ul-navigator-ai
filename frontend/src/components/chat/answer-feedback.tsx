"use client";

import { useState } from "react";
import { Flag, Loader2, ThumbsDown, ThumbsUp } from "lucide-react";
import { Button, Dialog, DialogContent, Select, Tip } from "@/components/ui";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

type Reason = "unsafe" | "misleading" | "privacy" | "other";

export function AnswerFeedback({ clientId, messageId, answer }: {
  clientId: string;
  messageId?: string | null;
  answer: string;
}) {
  const [rating, setRating] = useState<1 | -1 | null>(null);
  const [ratingPending, setRatingPending] = useState(false);
  const [ratingError, setRatingError] = useState("");
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<Reason>("unsafe");
  const [comment, setComment] = useState("");
  const [reportPending, setReportPending] = useState(false);
  const [reportError, setReportError] = useState("");
  const [reported, setReported] = useState(false);

  async function rate(value: 1 | -1) {
    if (!messageId || !clientId || ratingPending || rating) return;
    setRatingPending(true); setRatingError("");
    try {
      const result = await api<{ ok: boolean }>("/api/feedback", {
        method: "POST", signal: AbortSignal.timeout(15_000),
        body: JSON.stringify({ message_id: messageId, client_id: clientId, rating: value }),
      });
      if (!result.ok) throw new Error("Not accepted");
      setRating(value);
    } catch {
      setRatingError("Your feedback wasn’t sent. Please try again.");
    } finally { setRatingPending(false); }
  }

  async function report(event: React.FormEvent) {
    event.preventDefault();
    if (!clientId || reportPending || reported) return;
    setReportPending(true); setReportError("");
    try {
      const result = await api<{ ok: boolean; report_id: string }>("/api/reports", {
        method: "POST", signal: AbortSignal.timeout(15_000),
        body: JSON.stringify({ client_id: clientId, message_id: messageId || null,
          answer: messageId ? undefined : answer.slice(0, 32000), reason, comment: comment.trim() || null }),
      });
      if (!result.ok || !result.report_id) throw new Error("Not accepted");
      setReported(true); setOpen(false);
    } catch {
      setReportError("Your report wasn’t sent. Please try again. Your details are still here.");
    } finally { setReportPending(false); }
  }

  return <>
    {messageId && <>
      <Tip label="Helpful"><Button variant="ghost" size="icon" className={cn("h-10 w-10", rating === 1 && "text-emerald")} aria-label="Helpful" aria-pressed={rating === 1} disabled={!clientId || ratingPending || !!rating} onClick={() => { void rate(1); }}><ThumbsUp className="h-4 w-4" /></Button></Tip>
      <Tip label="Not helpful"><Button variant="ghost" size="icon" className={cn("h-10 w-10", rating === -1 && "text-danger")} aria-label="Not helpful" aria-pressed={rating === -1} disabled={!clientId || ratingPending || !!rating} onClick={() => { void rate(-1); }}><ThumbsDown className="h-4 w-4" /></Button></Tip>
    </>}
    <Button variant="ghost" size="sm" className="min-h-10" disabled={!clientId || reported} onClick={() => setOpen(true)}><Flag className="h-3.5 w-3.5" />{reported ? "Report sent" : "Report answer"}</Button>
    {ratingPending && <span role="status" className="text-xs">Sending feedback…</span>}
    {rating && <span role="status" className="text-xs">Feedback received.</span>}
    {ratingError && <p role="alert" className="basis-full text-xs text-danger">{ratingError}</p>}
    {reported && <p role="status" className="basis-full text-xs">Report received. Thank you for helping improve UL Navigator AI.</p>}
    <Dialog open={open} onOpenChange={value => { if (!reportPending) setOpen(value); }}>
      <DialogContent title="Report this answer" description="Flag unsafe, offensive or otherwise inappropriate content for developer review.">
        <form onSubmit={report} className="space-y-4">
          <label className="block text-sm font-medium">Reason<Select value={reason} onChange={event => setReason(event.target.value as Reason)} className="mt-2 w-full" disabled={reportPending}>
            <option value="unsafe">Unsafe or inappropriate</option>
            <option value="misleading">Incorrect or misleading</option>
            <option value="privacy">Privacy concern</option>
            <option value="other">Other</option>
          </Select></label>
          <label className="block text-sm font-medium">Tell us more (optional)<textarea value={comment} onChange={event => setComment(event.target.value)} maxLength={1000} rows={4} disabled={reportPending} className="mt-2 w-full rounded-xl border border-border bg-background p-3 text-base outline-none focus:border-emerald focus:ring-2 focus:ring-emerald/20" /></label>
          <p className="text-xs leading-relaxed text-muted">The developer will receive this answer, your selected reason and any details you include. Please keep sensitive personal information out of your note. Reports are stored separately from chat history for safety review.</p>
          {reportError && <p role="alert" className="text-sm text-danger">{reportError}</p>}
          <div className="flex flex-wrap justify-end gap-2"><Button type="button" variant="outline" disabled={reportPending} onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" disabled={reportPending || !clientId}>{reportPending && <Loader2 className="h-4 w-4 animate-spin" />}{reportPending ? "Sending report…" : "Send report"}</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  </>;
}
