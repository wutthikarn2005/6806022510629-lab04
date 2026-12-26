// รายการอุปกรณ์ทั้งหมด (จาก Lab 3 ให้ไว้ ไม่ต้องแก้)
import type { Equipment } from "../types";
import { EquipmentRow } from "./EquipmentRow";

interface ListProps {
  items: Equipment[];
}

export function EquipmentList({ items }: ListProps) {
  return (
    <ul>
      {items.map((item) => (
        <EquipmentRow key={item.id} item={item} />
      ))}
    </ul>
  );
}
