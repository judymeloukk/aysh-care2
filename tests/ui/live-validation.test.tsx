// Live form validation (web capstone 2.1): fields check themselves on blur and while typing, and the form does not
// send anything while a field is wrong. The rules reuse the server's patterns and password policy.
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Field, SubmitButton, useSubmit } from "@/components/ui/kit";
import { futureDate, newPassword, price, sameAs, settingValue } from "@/lib/field-rules";

function SignUp({ send }: { send: (data: FormData) => Promise<unknown> }) {
  const form = useSubmit(send);
  return (
    <form onSubmit={form.onSubmit} noValidate>
      {form.error && <p role="alert">{form.error}</p>}
      <Field label="E-mail address" name="email" type="email" required />
      <Field label="Password" name="password" type="password" required rules={[newPassword]} />
      <Field label="Repeat the password" name="confirmPassword" type="password" required rules={[sameAs("password")]} />
      <SubmitButton busy={form.busy}>Create account</SubmitButton>
    </form>
  );
}

describe("live field validation", () => {
  it("shows the server's wording when the user leaves a wrong field, and clears it once fixed", () => {
    render(<SignUp send={vi.fn()} />);
    const email = screen.getByLabelText("E-mail address");
    fireEvent.change(email, { target: { value: "not-an-email" } });
    fireEvent.blur(email);
    expect(email).toHaveAttribute("aria-invalid", "true");
    expect(email).toHaveAccessibleDescription("Enter a valid e-mail address.");
    fireEvent.change(email, { target: { value: "sara@example.com" } });
    expect(email).not.toHaveAttribute("aria-invalid");
  });

  it("checks the password policy and the repeated password", () => {
    render(<SignUp send={vi.fn()} />);
    const pw = screen.getByLabelText("Password");
    fireEvent.change(pw, { target: { value: "short" } });
    fireEvent.blur(pw);
    expect(pw).toHaveAccessibleDescription("Use at least 8 characters. Include at least one digit.");
    const again = screen.getByLabelText("Repeat the password");
    fireEvent.change(again, { target: { value: "other" } });
    fireEvent.blur(again);
    expect(again).toHaveAccessibleDescription("Passwords do not match.");
  });

  it("sends nothing while a field is wrong and focuses the first one", () => {
    const send = vi.fn();
    render(<SignUp send={send} />);
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(send).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("Check the highlighted fields.");
    expect(screen.getByLabelText("E-mail address")).toHaveFocus();
    expect(screen.getByLabelText("E-mail address")).toHaveAccessibleDescription("This field is required.");
  });

  it("sends the form once every field is right", async () => {
    const send = vi.fn().mockResolvedValue({});
    render(<SignUp send={send} />);
    fireEvent.change(screen.getByLabelText("E-mail address"), { target: { value: "sara@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "Secret123" } });
    fireEvent.change(screen.getByLabelText("Repeat the password"), { target: { value: "Secret123" } });
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1));
  });

  it("keeps a server message until the user edits the field", () => {
    const { rerender } = render(<Field label="E-mail address" name="email" type="email" error="This e-mail address is already registered." />);
    const email = screen.getByLabelText("E-mail address");
    expect(email).toHaveAccessibleDescription("This e-mail address is already registered.");
    fireEvent.change(email, { target: { value: "new@example.com" } });
    rerender(<Field label="E-mail address" name="email" type="email" error="This e-mail address is already registered." />);
    expect(email).not.toHaveAttribute("aria-invalid");
  });
});

describe("field rules", () => {
  it("price, expiry date and settings", () => {
    expect(price("45.00", null)).toBeNull();
    expect(price("0", null)).toMatch(/greater than 0/);
    expect(price("1.234", null)).toMatch(/greater than 0/);
    expect(futureDate("2000-01-01", null)).toBe("The expiry date must be in the future.");
    expect(futureDate("2999-01-01", null)).toBeNull();
    expect(settingValue("int")("3.5", null)).toMatch(/whole number/);
    expect(settingValue("money")("29.50", null)).toBeNull();
  });
});
