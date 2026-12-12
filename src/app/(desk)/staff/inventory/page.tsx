import { Suspense } from "react";
import { InventoryDesk } from "@/components/desk/inventory";

export const metadata = { title: "Inventory" };

export default function StaffInventory() {
  return (
    <Suspense>
      <InventoryDesk />
    </Suspense>
  );
}
