import type { SyntheticEvent } from "react";
import { useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Send, Trash2 } from "lucide-react";

import { ConfirmDialog } from "@/client/components/ConfirmDialog";
import { cn } from "@/client/components/shadcn/lib/utils";
import { Button } from "@/client/components/shadcn/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/client/components/shadcn/ui/card";
import { Input } from "@/client/components/shadcn/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/client/components/shadcn/ui/select";
import { useAuction } from "@/client/context/auction";
import { trpc } from "@/client/router/trpc";

const EVERYONE = "everyone";

/** Messages between teams, and the auction's announcements. */
export function Chat({ className }: { className?: string }) {
  const { auction, season, myTeamId, isCommissioner, getTeam } = useAuction();
  const [to, setTo] = useState(EVERYONE);
  const [text, setText] = useState("");
  const listRef = useRef<HTMLOListElement>(null);
  const say = useMutation(
    trpc.auction.say.mutationOptions({ onSuccess: () => setText("") }),
  );

  const [isClearing, setIsClearing] = useState(false);
  const clear = useMutation(trpc.commissioner.clearChat.mutationOptions());

  const lastId = auction.feed.at(-1)?.id;
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [lastId]);

  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    if (!text.trim()) return;
    say.mutate({ to: to === EVERYONE ? null : to, text });
  };
  const items = {
    [EVERYONE]: "Everyone",
    ...Object.fromEntries(
      season.franchises
        .filter(({ id }) => id !== myTeamId)
        .map(({ id, name }) => [id, name]),
    ),
  };

  return (
    <Card className={cn("min-w-0", { "pb-3": myTeamId }, className)}>
      <CardHeader>
        <CardTitle>Chat</CardTitle>
        {isCommissioner && (
          <CardAction>
            <Button
              variant="ghost"
              size="sm"
              disabled={clear.isPending}
              onClick={() => setIsClearing(true)}
            >
              <Trash2 />
              Clear
            </Button>
            <ConfirmDialog
              isOpen={isClearing}
              onClose={() => setIsClearing(false)}
              onConfirm={() => clear.mutate()}
              title="Clear the chat?"
              description="This deletes every message and announcement for everyone, private messages too. It can't be undone."
              confirmLabel="Clear chat"
            />
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="flex min-h-0 flex-1 flex-col">
        <ol
          ref={listRef}
          aria-live="polite"
          className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pe-1"
        >
          {auction.feed.map((entry) =>
            entry.from === null ? (
              <li
                key={entry.id}
                className="rounded-md bg-surface-inset px-3 py-1.5 text-center text-xs text-muted-foreground"
              >
                {entry.text}
              </li>
            ) : (
              <li key={entry.id} className="flex gap-2">
                <span
                  className={cn(
                    "min-w-0 rounded-lg bg-surface-raised px-3 py-1.5",
                    {
                      "bg-selected text-selected-foreground":
                        entry.from === myTeamId,
                    },
                  )}
                >
                  <span className="block text-xs opacity-80">
                    {getTeam(entry.from)?.name}
                    {entry.to && ` to ${getTeam(entry.to)?.name}, private`}
                  </span>
                  <span className="wrap-break-word">{entry.text}</span>
                </span>
              </li>
            ),
          )}
        </ol>
      </CardContent>
      {myTeamId && (
        <CardFooter className="border-t px-3 [.border-t]:pt-3">
          <form
            onSubmit={submit}
            className="flex min-w-0 flex-1 flex-col gap-2"
          >
            <Select
              items={items}
              value={to}
              onValueChange={(value) => setTo(value ?? EVERYONE)}
            >
              <SelectTrigger aria-label="Send to" className="w-full">
                <span className="text-muted-foreground">Send to</span>
                <SelectValue className="min-w-0 flex-1 truncate font-medium" />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(items).map(([id, name]) => (
                  <SelectItem key={id} value={id}>
                    {name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="flex gap-2">
              <Input
                aria-label="Message"
                placeholder="Say something"
                maxLength={500}
                value={text}
                onChange={(event) => setText(event.target.value)}
              />
              <Button
                type="submit"
                size="icon"
                aria-label="Send"
                disabled={say.isPending || !text.trim()}
              >
                <Send />
              </Button>
            </div>
          </form>
        </CardFooter>
      )}
    </Card>
  );
}
