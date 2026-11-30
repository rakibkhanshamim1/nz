"use client";

import { useState } from "react";
import { PRESET_SIZES, PRODUCT_LIMITS, SIZE_PATTERN } from "@/db/validation/product.validation";
import { FieldError, PlusIcon, XIcon } from "./FormSection";

interface Props {
  sizes: string[];
  /** Sizes marked sold out — still listed on the site but customers can't order them */
  soldOutSizes: string[];
  /** Stock per size as typed ("" = not set) */
  sizeStock: Record<string, string>;
  error?: string;
  stockError?: string;
  onChange: (sizes: string[]) => void;
  onSoldOutChange: (soldOutSizes: string[]) => void;
  onSizeStockChange: (sizeStock: Record<string, string>) => void;
}

const order = (s: string) => {
  const i = (PRESET_SIZES as readonly string[]).indexOf(s);
  return i < 0 ? 99 : i;
};

export default function ProductSizes({
  sizes,
  soldOutSizes,
  sizeStock,
  error,
  stockError,
  onChange,
  onSoldOutChange,
  onSizeStockChange,
}: Props) {
  const [draft, setDraft] = useState("");
  const [localErr, setLocalErr] = useState("");
  const full = sizes.length >= PRODUCT_LIMITS.sizesMax;

  function add(raw: string) {
    const v = raw.trim().toUpperCase();
    setLocalErr("");
    if (!v) return;
    if (!SIZE_PATTERN.test(v)) return setLocalErr("Use letters and numbers only (max 6)");
    if (sizes.includes(v)) return setLocalErr(`${v} is already added`);
    if (full) return setLocalErr(`You can add up to ${PRODUCT_LIMITS.sizesMax} sizes`);
    onChange([...sizes, v].sort((a, b) => order(a) - order(b)));
    setDraft("");
  }

  function toggleSoldOut(size: string) {
    onSoldOutChange(
      soldOutSizes.includes(size) ? soldOutSizes.filter((s) => s !== size) : [...soldOutSizes, size],
    );
  }

  const soldOutCount = sizes.filter((s) => soldOutSizes.includes(s)).length;

  return (
    <div>
      <p className="sub-h">
        Sizes * <span className="text-[var(--mute)] font-medium">({sizes.length})</span>
        {soldOutCount > 0 && (
          <span className="ml-2 text-xs font-semibold text-red-500">{soldOutCount} sold out</span>
        )}
      </p>
      <p className="text-xs text-[var(--mute)] -mt-1 mb-2">
        Click a size to mark it <b>sold out</b> — customers will see it crossed out and can&apos;t order it. Click again to make it available.
      </p>
      <div className="flex flex-wrap gap-2 mb-3 min-h-[38px]">
        {sizes.length ? (
          sizes.map((s) => {
            const soldOut = soldOutSizes.includes(s);
            return (
              <span
                key={s}
                className={`size-chip ${soldOut ? "!border-red-400/60 !bg-red-500/10" : ""}`}
                title={soldOut ? `${s} is sold out — click to make it available` : `Click to mark ${s} as sold out`}
              >
                <button
                  type="button"
                  aria-pressed={soldOut}
                  aria-label={soldOut ? `Mark size ${s} available` : `Mark size ${s} sold out`}
                  onClick={() => toggleSoldOut(s)}
                  className="inline-flex items-center gap-1"
                >
                  <span className={soldOut ? "line-through text-red-500" : ""}>{s}</span>
                  {soldOut && <span className="text-[10px] font-semibold text-red-500 no-underline">Sold out</span>}
                </button>
                <button type="button" aria-label={`Remove size ${s}`} onClick={() => onChange(sizes.filter((x) => x !== s))}>
                  <XIcon />
                </button>
              </span>
            );
          })
        ) : (
          <span className="text-sm text-[var(--mute)] self-center">No sizes yet — add at least one.</span>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-2 flex-1 min-w-[220px]">
          <input
            id="size-input"
            className={`inp !h-10 text-sm uppercase mono ${error ? "err" : ""}`}
            placeholder="Size name, e.g. 3XL"
            maxLength={6}
            autoComplete="off"
            value={draft}
            aria-label="New size"
            aria-invalid={!!error}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                add(draft);
              }
            }}
          />
          <button type="button" className="btn-solid !h-10 !px-4 text-sm shrink-0" disabled={full} onClick={() => add(draft)}>
            <PlusIcon />
            Add Size
          </button>
        </div>
        <div className="flex gap-1.5 items-center flex-wrap">
          <span className="text-xs text-[var(--mute)] mr-1">Quick add:</span>
          {PRESET_SIZES.map((s) => (
            <button key={s} type="button" className="q-chip" disabled={sizes.includes(s) || full} onClick={() => add(s)}>
              {s}
            </button>
          ))}
        </div>
      </div>
      <p className="hint">
        <FieldError id="sizes-err" message={localErr || error} />
      </p>

      {sizes.length > 0 && (
        <div className="mt-4">
          <p className="sub-h !mb-0.5">
            Stock per size <span className="text-[var(--mute)] font-normal text-xs">— optional</span>
          </p>
          <p className="text-xs text-[var(--mute)] mb-3">
            Fill in every size to track stock separately (the total updates automatically and each order reduces
            that size). Leave all empty to use one total stock. A size with 0 shows as sold out.
          </p>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
            {sizes.map((s) => {
              const v = sizeStock[s] ?? "";
              const zero = v !== "" && Number(v) === 0;
              return (
                <label key={s} className="block">
                  <span className={`block text-xs font-semibold mb-1 mono ${zero ? "text-red-500" : ""}`}>
                    {s}
                    {zero && <span className="ml-1 font-normal">(0)</span>}
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    className={`inp !h-10 text-sm text-center mono ${stockError && v === "" ? "err" : ""}`}
                    placeholder="—"
                    value={v}
                    aria-label={`Stock for size ${s}`}
                    aria-invalid={!!stockError}
                    aria-describedby="size-stock-err"
                    onChange={(e) =>
                      onSizeStockChange({ ...sizeStock, [s]: e.target.value.replace(/\D/g, "").slice(0, 6) })
                    }
                  />
                </label>
              );
            })}
          </div>
          <p className="hint">
            <FieldError id="size-stock-err" message={stockError} />
          </p>
        </div>
      )}
    </div>
  );
}
