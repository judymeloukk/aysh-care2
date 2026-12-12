import type { Metadata } from "next";
import { EmailOnlyForm } from "../../email-only-form";

export const metadata: Metadata = { title: "Send the verification link again" };

export default function ResendPage() {
  return <EmailOnlyForm title="Send the verification link again" endpoint="/auth/resend-verification" button="Send the link" />;
}
