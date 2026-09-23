import { useState } from "react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/lib/auth";
import { REPORT_REASONS, friendlyError } from "@/lib/tayo";
import { reportTarget } from "@/lib/social";

export function ReportDialog({
  open,
  onOpenChange,
  targetType,
  targetId,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  targetType: "user" | "post" | "message" | "comment";
  targetId: string;
}) {
  const { user } = useAuth();
  const [reason, setReason] = useState<string>("");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!user || !reason) {
      toast.error("Please choose a reason.");
      return;
    }
    setBusy(true);
    try {
      await reportTarget({ reporterId: user.id, targetType, targetId, reason, details });
      toast.success("Thanks — our moderators will review this.");
      onOpenChange(false);
      setReason("");
      setDetails("");
    } catch (error) {
      toast.error(friendlyError(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-3xl">
        <DialogHeader>
          <DialogTitle>Report this {targetType}</DialogTitle>
          <DialogDescription>Tell us what's wrong. Reports are confidential.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-2">
          {REPORT_REASONS.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setReason(r)}
              className={`rounded-2xl border px-3 py-2.5 text-xs font-medium ${
                reason === r
                  ? "border-transparent bg-gradient-brand text-primary-foreground"
                  : "border-border bg-secondary text-muted-foreground"
              }`}
            >
              {r}
            </button>
          ))}
        </div>
        <Textarea
          rows={3}
          maxLength={1000}
          placeholder="Add any details (optional)"
          value={details}
          onChange={(e) => setDetails(e.target.value)}
        />
        <Button
          disabled={busy}
          onClick={() => void submit()}
          className="w-full rounded-full bg-gradient-brand text-primary-foreground hover:opacity-90"
        >
          Submit report
        </Button>
      </DialogContent>
    </Dialog>
  );
}
