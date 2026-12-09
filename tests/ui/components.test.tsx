// UI component tests (jsdom): bill display, accessible form fields and status labels.
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Bill } from "@/components/shop/bill";
import { Field, Pager, StatusBadge } from "@/components/ui/kit";
import { egp } from "@/lib/format";

describe("TC-24 / TC-25 the bill on the cart page", () => {
  it("shows the delivery fee and how much more is needed for free delivery", () => {
    render(<Bill bill={{ subtotal: "66.00", deliveryFee: "30.00", total: "96.00", freeDelivery: false, freeFrom: "500.00" }} />);
    expect(screen.getByText("66 EGP")).toBeInTheDocument();
    expect(screen.getByText("30 EGP")).toBeInTheDocument();
    expect(screen.getByText("96 EGP")).toBeInTheDocument();
    expect(screen.getByText(/Add 434 EGP more for free delivery/)).toBeInTheDocument();
  });
  it("shows free delivery above the threshold", () => {
    render(<Bill bill={{ subtotal: "600.00", deliveryFee: "0.00", total: "600.00", freeDelivery: true, freeFrom: "500.00" }} />);
    expect(screen.getByText("Free")).toBeInTheDocument();
    expect(screen.queryByText(/more for free delivery/)).not.toBeInTheDocument();
  });
});

describe("TC-03 form fields report errors accessibly (NFR-013)", () => {
  it("links the label, the hint and the error to the input", () => {
    render(<Field label="E-mail address" name="email" hint="We send the receipt here." error="Enter a valid e-mail address." />);
    const input = screen.getByLabelText("E-mail address");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription(/Enter a valid e-mail address/);
    expect(input).toHaveAccessibleDescription(/We send the receipt here/);
  });
});

describe("TC-43 order status labels and paging", () => {
  it("uses customer wording for statuses", () => {
    render(<StatusBadge status="AWAITING_RX" />);
    expect(screen.getByText("Waiting for prescription check")).toBeInTheDocument();
  });
  it("moves between pages", () => {
    const onPage = vi.fn();
    render(<Pager page={2} totalPages={3} onPage={onPage} />);
    fireEvent.click(screen.getByRole("button", { name: /next/i }));
    expect(onPage).toHaveBeenCalledWith(3);
  });
  it("formats amounts with separators", () => {
    expect(egp("21487.5")).toBe("21,487.50 EGP");
    expect(egp("33.00")).toBe("33 EGP");
  });
});
