import type { ComponentProps } from "react";
import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

import { Button } from "@/client/components/shadcn/ui/button";
import { Input } from "@/client/components/shadcn/ui/input";

/** A password field with a button that shows what was typed. */
export function PasswordInput(
  props: Omit<ComponentProps<typeof Input>, "type" | "className">,
) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      {/* Edge adds its own reveal button, which would be a second one */}
      <Input
        {...props}
        type={visible ? "text" : "password"}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        className="pe-10 [&::-ms-reveal]:hidden"
      />
      <Button
        variant="ghost"
        size="icon"
        aria-label={visible ? "Hide password" : "Show password"}
        className="absolute inset-y-0 end-0 text-muted-foreground hover:bg-transparent hover:text-foreground"
        onClick={() => setVisible(!visible)}
      >
        {visible ? <EyeOff /> : <Eye />}
      </Button>
    </div>
  );
}
