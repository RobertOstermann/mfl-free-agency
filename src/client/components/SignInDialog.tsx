import type { SyntheticEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { LogIn } from "lucide-react";

import type { ButtonProps } from "@/client/components/shadcn/ui/button";
import { Button } from "@/client/components/shadcn/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/client/components/shadcn/ui/dialog";
import { Input } from "@/client/components/shadcn/ui/input";
import { Label } from "@/client/components/shadcn/ui/label";
import { trpc } from "@/client/router/trpc";
import { PasswordInput } from "./PasswordInput";

/** Sign in with an MFL account, which decides the team. */
export function SignInDialog({ size }: { size?: ButtonProps["size"] }) {
  const signIn = useMutation(
    trpc.session.signIn.mutationOptions({
      // Loading the page again also reopens the live connection as the team
      onSuccess: () => window.location.reload(),
    }),
  );

  const submit = (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    signIn.mutate({
      username: String(data.get("username")),
      password: String(data.get("password")),
    });
  };

  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button size={size}>
            <LogIn />
            Sign in
          </Button>
        }
      />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Sign in with MyFantasyLeague</DialogTitle>
          <DialogDescription>
            Your MFL account decides your team. Your password is sent to MFL to
            check, and isn&apos;t saved here.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <div>
            <Label htmlFor="username">MFL username</Label>
            <Input
              id="username"
              name="username"
              autoComplete="username"
              autoCapitalize="none"
              required
            />
          </div>
          <div>
            <Label htmlFor="password">MFL password</Label>
            <PasswordInput
              id="password"
              name="password"
              autoComplete="current-password"
              required
            />
          </div>
          {signIn.error && (
            <p role="alert" className="text-sm text-destructive">
              {signIn.error.message}
            </p>
          )}
          <Button
            type="submit"
            size="lg"
            disabled={signIn.isPending || signIn.isSuccess}
          >
            {signIn.isPending || signIn.isSuccess ? "Signing in…" : "Sign in"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
