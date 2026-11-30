// Server-only: takes product stock for orders and gives it back (e.g. when an order is cancelled).
import mongoose from "mongoose";
import Product from "@/db/models/Product";

export interface StockLine {
  product: mongoose.Types.ObjectId | string;
  quantity: number;
  /** The ordered size label; per-size stock is used when the product tracks it for this size */
  size?: string;
}

interface ResolvedLine {
  product: mongoose.Types.ObjectId;
  quantity: number;
  /** Exact key in product.sizeStock, when the product tracks stock per size */
  sizeKey?: string;
}

/** Match each line to its product's sizeStock key (case-insensitive), looked up from the DB. */
async function resolve(lines: StockLine[]): Promise<ResolvedLine[]> {
  const ids = Array.from(new Set(lines.map((l) => String(l.product))));
  const products = await Product.find({ _id: { $in: ids } }).select("sizeStock").lean();
  const keysById = new Map(
    products.map((p) => [String(p._id), Object.keys((p.sizeStock ?? {}) as Record<string, number>)]),
  );
  return lines
    .filter((l) => l.quantity > 0)
    .map((l) => {
      const keys = keysById.get(String(l.product)) ?? [];
      const sizeKey = l.size ? keys.find((k) => k.toUpperCase() === l.size!.toUpperCase()) : undefined;
      return { product: new mongoose.Types.ObjectId(String(l.product)), quantity: l.quantity, sizeKey };
    });
}

function incFor(line: ResolvedLine, sign: 1 | -1): Record<string, number> {
  const inc: Record<string, number> = { stock: sign * line.quantity };
  if (line.sizeKey) inc[`sizeStock.${line.sizeKey}`] = sign * line.quantity;
  return inc;
}

async function giveBack(lines: ResolvedLine[]) {
  for (const line of lines) {
    // A deleted product simply matches nothing
    await Product.updateOne({ _id: line.product }, { $inc: incFor(line, 1) }).catch((err) =>
      console.error("[orderStock] could not return stock:", err),
    );
  }
}

/**
 * Takes stock for every line, or none at all. Each update only succeeds when enough is still left
 * (total, and the size's own count when tracked), so two buyers can't both get the last unit.
 */
export async function reserveStock(lines: StockLine[]): Promise<{ ok: true } | { ok: false }> {
  const resolved = await resolve(lines);
  const taken: ResolvedLine[] = [];
  for (const line of resolved) {
    const filter: Record<string, unknown> = { _id: line.product, stock: { $gte: line.quantity } };
    if (line.sizeKey) filter[`sizeStock.${line.sizeKey}`] = { $gte: line.quantity };
    const res = await Product.updateOne(filter, { $inc: incFor(line, -1) });
    if (res.modifiedCount !== 1) {
      await giveBack(taken);
      return { ok: false };
    }
    taken.push(line);
  }
  return { ok: true };
}

/** Puts the lines' quantities back into stock (total, and the size's own count when tracked). */
export async function releaseStock(lines: StockLine[]): Promise<void> {
  await giveBack(await resolve(lines));
}
