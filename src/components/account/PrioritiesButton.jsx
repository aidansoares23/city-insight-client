import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/Dialog.jsx";
import LivabilityPriorities from "@/components/account/LivabilityPriorities";

/**
 * "Change" link that opens the priority sliders in a dialog, for everyone: signed-out
 * visitors' priorities live in their browser, so they can adjust them too.
 */
export default function PrioritiesButton({ className, children = "Change" }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        {children}
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>What matters to you</DialogTitle>
            <DialogDescription>Your fit weighs each part of livability by these.</DialogDescription>
          </DialogHeader>
          <LivabilityPriorities onDone={() => setOpen(false)} compact />
        </DialogContent>
      </Dialog>
    </>
  );
}
