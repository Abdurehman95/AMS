import { type ReactNode } from "react";
import { AiItSupportAssistant } from "@/features/custodian/ai-support/ai-it-support-assistant";

export default function CustodianLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <>
      {children}
      <AiItSupportAssistant />
    </>
  );
}

