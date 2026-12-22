import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { RefreshCw, Upload } from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/client/components/ConfirmDialog";
import { Badge } from "@/client/components/shadcn/ui/badge";
import { Button } from "@/client/components/shadcn/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/client/components/shadcn/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/client/components/shadcn/ui/table";
import { useAuction } from "@/client/context/auction";
import { trpc } from "@/client/router/trpc";
import { formatMoney } from "@/client/utilities/format";

const STATUSES = {
  add: { label: "To add", variant: "default" },
  salary: { label: "Salary to change", variant: "warning" },
  done: { label: "On MFL", variant: "success" },
  conflict: { label: "On another roster", variant: "destructive" },
} as const;

/** Puts the auction's signings on the teams' MFL rosters. */
export function MflExport({ canExport }: { canExport: boolean }) {
  const { auction, getTeam } = useAuction();
  const queryClient = useQueryClient();
  const [method, setMethod] = useState<"auction" | "add">("auction");
  const [isConfirming, setIsConfirming] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const hasSignings = Object.values(auction.signings).some(
    ({ teamId }) => teamId,
  );
  const preview = useQuery(
    trpc.commissioner.exportPreview.queryOptions(undefined, {
      enabled: hasSignings,
      staleTime: 0,
    }),
  );
  const send = useMutation(
    trpc.commissioner.exportSignings.mutationOptions({
      onSuccess: (result) => {
        setErrors(result.errors);
        const isDone = result.rows.every(({ status }) => status === "done");
        if (isDone) toast.success("Every signing is on MFL");
        else toast.warning("Some signings aren't on MFL yet");
      },
      onSettled: () =>
        queryClient.invalidateQueries({
          queryKey: trpc.commissioner.exportPreview.queryKey(),
        }),
    }),
  );
  const rows = hasSignings ? (preview.data ?? []) : [];
  const toSend = rows.filter(
    ({ status }) => status === "add" || status === "salary",
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Send signings to MFL</CardTitle>
        <CardDescription>
          Adds signed players to their team&apos;s roster with their salary and
          the last year of their contract. Nothing else on MFL is changed, and
          sending again only sends what is missing.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {!hasSignings && <p>Signed players show up here.</p>}
        {preview.error && (
          <p role="alert" className="text-destructive">
            MFL&apos;s rosters couldn&apos;t be read: {preview.error.message}
          </p>
        )}
        {rows.length > 0 && (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Player</TableHead>
                  <TableHead>Team</TableHead>
                  <TableHead>Salary</TableHead>
                  <TableHead>Through</TableHead>
                  <TableHead>MFL</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.playerId}>
                    <TableCell>{row.name}</TableCell>
                    <TableCell>{getTeam(row.teamId)?.name}</TableCell>
                    <TableCell className="tabular-nums">
                      {formatMoney(row.salary)}
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {row.contractYear}
                    </TableCell>
                    <TableCell>
                      <Badge variant={STATUSES[row.status].variant}>
                        {STATUSES[row.status].label}
                      </Badge>
                      {row.status === "conflict" && row.current && (
                        <span className="ms-2 text-sm">
                          {getTeam(row.current.teamId)?.name}. Move the player
                          on MFL first
                        </span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
        {errors.length > 0 && (
          <div role="alert" className="text-destructive">
            <p>MFL refused part of this:</p>
            <ul className="list-disc ps-5">
              {errors.map((error) => (
                <li key={error}>{error}</li>
              ))}
            </ul>
            {method === "auction" && (
              <p className="text-foreground">
                If players weren&apos;t added, try again one by one.
              </p>
            )}
          </div>
        )}
        {hasSignings && (
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ["auction", "As auction results"],
                ["add", "One by one"],
              ] as const
            ).map(([value, label]) => (
              <Button
                key={value}
                variant="chip"
                aria-pressed={method === value}
                onClick={() => setMethod(value)}
              >
                {label}
              </Button>
            ))}
            <Button
              variant="ghost"
              disabled={preview.isFetching}
              onClick={() => void preview.refetch()}
            >
              <RefreshCw />
              Check MFL again
            </Button>
            <Button
              className="ms-auto"
              disabled={!canExport || !toSend.length || send.isPending}
              onClick={() => setIsConfirming(true)}
            >
              <Upload />
              {send.isPending ? "Sending…" : `Send ${toSend.length} to MFL`}
            </Button>
          </div>
        )}
        {hasSignings && !canExport && (
          <p className="text-warning">
            The server restarted since you signed in. Sign out and in again to
            send to MFL.
          </p>
        )}
      </CardContent>
      <ConfirmDialog
        isOpen={isConfirming}
        onClose={() => setIsConfirming(false)}
        onConfirm={() =>
          send.mutate({
            playerIds: toSend.map(({ playerId }) => playerId),
            method,
          })
        }
        title="Send signings to MFL?"
        description={`This changes ${toSend.length} ${toSend.length === 1 ? "player" : "players"} on the real MFL league.`}
        confirmLabel="Send to MFL"
        variant="default"
      />
    </Card>
  );
}
