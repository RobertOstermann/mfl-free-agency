import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/client/components/shadcn/ui/dialog";
import { EligibleTable } from "@/client/pages/commissioner/players/EligibleTable";

type PlayerPickerDialogProps = {
  title: string;
  description: string;
  /** Players to leave out, such as ones already picked */
  excludeIds?: string[];
  onSelect: (id: string) => void;
  onClose: () => void;
};

/** Every eligible player in a table, to choose one. Closes once chosen. */
export function PlayerPickerDialog({
  title,
  description,
  excludeIds,
  onSelect,
  onClose,
}: PlayerPickerDialogProps) {
  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose();
      }}
    >
      <DialogContent className="max-h-[calc(100%-2rem)] grid-cols-[minmax(0,1fr)] overflow-y-auto sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <EligibleTable
          action="select"
          excludeIds={excludeIds}
          onAction={(id) => {
            onSelect(id);
            onClose();
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
