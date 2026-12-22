import { POSITIONS } from "@/shared/season";

const order = new Map<string, number>(
  POSITIONS.map((position, index) => [position, index]),
);

/** In lineup order (quarterbacks first) rather than by name. */
export const comparePositions = (a: string, b: string) =>
  (order.get(a) ?? order.size) - (order.get(b) ?? order.size);
