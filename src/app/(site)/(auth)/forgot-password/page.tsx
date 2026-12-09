import type { Metadata } from "next";
import { EmailOnlyForm } from "../email-only-form";

export const metadata: Metadata = { title: "Reset your password" };

/** Password reset request (UC-19, FR-012). The answer is the same whether or not the address exists. */
export default function ForgotPage() {
  return <EmailOnlyForm title="Reset your password" intro="Enter your e-mail address and we will send you a link to choose a new password." endpoint="/auth/forgot-password" button="Send the reset link" />;
}
