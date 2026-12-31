"use client";

import { type CSSProperties, useEffect, useState } from "react";
import { Banknote, ChevronRight, CircleAlert, Pencil, Search } from "lucide-react";
import { Field } from "@/components/Field";
import { MoneyInput } from "@/components/MoneyInput";
import { Picker } from "@/components/Picker";
import { TaskForm } from "@/components/TaskForm";
import {
  assetCode,
  isFetched,
  LOT,
  parseQuantity,
  parseUnitPrice,
  priceRoute,
  showPrice,
  showQuantity,
  tradesInLots,
  unitPrice,
} from "@/lib/holdings";
import {
  accountCurrency,
  amountText,
  currencies,
  currencyLabel,
  dayLabel,
  type Holding,
  newId,
  parseMoney,
  today,
  type Workspace,
} from "@/lib/ledger";
import type { CloudConfig } from "@/lib/ledger-cloud-config";
import type { AssetMatch } from "@/lib/price-server";
import { findAssets } from "@/lib/prices";

type Choice = Pick<Holding, "kind" | "symbol" | "name"> & { detail?: string };

export function HoldingDialog({
  workspace,
  accountId,
  holding,
  cloud,
  close,
  save,
  onDelete,
}: {
  workspace: Workspace;
  accountId: string;
  holding?: Holding;
  cloud: CloudConfig | null;
  close: () => void;
  save: (holding: Holding) => Promise<void>;
  onDelete: () => void;
}) {
  const [id] = useState(newId);

  const account = workspace.accounts.find(row => row.id === accountId),
    currency = accountCurrency(account),
    owned = workspace.investment_holdings.filter(row => row.account_id === accountId);

  const [choice, setChoice] = useState<Choice | null>(holding ?? null);
  const [text, setText] = useState("");

  const [found, setFound] = useState<{ text: string; assets: AssetMatch[]; error: string }>({
    text: "",
    assets: [],
    error: "",
  });

  const lots = !!choice && tradesInLots(choice);
  const [inLots, setInLots] = useState(!holding || Number(holding.quantity) % LOT === 0);

  const [quantity, setQuantity] = useState(() =>
    holding
      ? showQuantity(
          tradesInLots(holding) && Number(holding.quantity) % LOT === 0
            ? String(Number(holding.quantity) / LOT)
            : holding.quantity,
        )
      : "",
  );

  const query = text.trim();

  useEffect(() => {
    if (choice || query.length < 2) {
      return;
    }

    const controller = new AbortController(),
      timer = setTimeout(() => {
        findAssets(cloud, query, controller.signal)
          .then(assets => setFound({ text: query, assets, error: "" }))
          .catch(error => {
            if (!controller.signal.aborted) {
              setFound({
                text: query,
                assets: [],
                error: error instanceof Error ? error.message : "Search isn’t working right now.",
              });
            }
          });
      }, 350);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, choice, cloud]);

  const pick = (next: Choice) => {
    const same = owned.find(row => row.kind === next.kind && row.symbol === next.symbol);
    setChoice(next);
    if (same) {
      setQuantity("");
    }
  };

  const existing =
    !holding && choice
      ? owned.find(row => row.kind === choice.kind && row.symbol === choice.symbol)
      : undefined;

  const parsed = choice ? parseQuantity(quantity, choice.kind) : null,
    units = lots
      ? inLots
        ? " lots"
        : " shares"
      : choice?.kind === "crypto"
        ? " " + assetCode(choice)
        : choice?.kind === "security"
          ? " shares"
          : "";

  const manual =
    choice?.kind === "custom" ||
    (!!holding && isFetched(holding) && (!holding.price || holding.price_source === "manual"));

  async function submit(data: FormData) {
    if (!choice || !account) {
      throw Error("Choose an asset first.");
    }
    if (existing) {
      throw Error(
        `${choice.name} is already in this account. Close this and select it to change the amount.`,
      );
    }
    const read = (key: string) => String(data.get(key) ?? "").trim();

    const name = choice.kind === "custom" ? read("name") : choice.name,
      symbol =
        choice.kind === "custom" && !holding ? name.toUpperCase().slice(0, 25) : choice.symbol;

    if (!name || name.length > 100) {
      throw Error("Enter a name up to 100 characters.");
    }
    if (
      choice.kind === "custom" &&
      owned.some(row => row.id !== holding?.id && row.kind === "custom" && row.symbol === symbol)
    ) {
      throw Error("An asset with this name is already in this account.");
    }

    const amount =
      parsed && lots && inLots ? parseQuantity(String(Number(parsed) * LOT), "security") : parsed;

    if (!amount) {
      throw Error("Enter how much you have, above zero.");
    }

    const paid = read("cost"),
      cost = paid ? parseMoney(paid, currency) : null;

    if (paid && cost === null) {
      throw Error("Enter what you paid as an amount, or leave it blank.");
    }

    const priced = read("price"),
      price = priced ? parseUnitPrice(priced, currency) : null;

    if ((priced && !price) || (choice.kind === "custom" && !price)) {
      throw Error("Enter a price above zero.");
    }
    const typed = price && price !== (holding?.price_source === "manual" ? holding.price : null);
    await save({
      id: holding?.id ?? id,
      account_id: accountId,
      kind: choice.kind,
      symbol,
      name,
      quantity: amount,
      cost_minor: cost,
      updated_on: today(),
      ...(typed
        ? {
            price,
            price_currency: currency,
            rate: "1",
            priced_at: new Date().toISOString(),
            price_source: "manual" as const,
          }
        : {
            price: holding?.price ?? null,
            price_currency: holding?.price_currency ?? null,
            rate: holding?.rate ?? null,
            priced_at: holding?.priced_at ?? null,
            price_source: holding?.price_source ?? null,
          }),
    });
  }

  const waiting = query.length >= 2 && found.text !== query;
  return (
    <TaskForm
      title={holding ? holding.name : "Add an asset"}
      subtitle={account?.name}
      close={close}
      submit={submit}
      label={holding ? "Save changes" : "Add asset"}
      disabled={!choice || !!existing}
    >
      {!choice ? (
        <div className="full asset-search">
          <label className="search-field">
            <Search size={17} aria-hidden="true" />
            <input
              value={text}
              onChange={event => setText(event.target.value)}
              onKeyDown={event => {
                if (event.key === "Enter") {
                  event.preventDefault();
                }
              }}
              placeholder="Bitcoin, BTC, BBCA…"
              aria-label="Search for an asset"
              autoFocus
              autoComplete="off"
              spellCheck={false}
              maxLength={40}
            />
          </label>
          <div className="asset-results" role="group" aria-label="Results" aria-live="polite">
            {waiting ? (
              <p className="muted">Searching…</p>
            ) : query.length >= 2 && found.error ? (
              <p className="muted">{found.error} You can still add it yourself below.</p>
            ) : query.length >= 2 && !found.assets.length ? (
              <p className="muted">Nothing found for “{query}”. You can add it yourself below.</p>
            ) : (
              query.length >= 2 &&
              found.assets.map(asset => (
                <button type="button" key={asset.kind + asset.symbol} onClick={() => pick(asset)}>
                  <span className="asset-code" data-kind={asset.kind} aria-hidden="true">
                    {assetCode(asset).slice(0, 4)}
                  </span>
                  <span className="asset-name">
                    <strong>{asset.name}</strong>
                    <small>
                      {assetCode(asset)} · {asset.detail}
                    </small>
                  </span>
                  <ChevronRight size={15} aria-hidden="true" />
                </button>
              ))
            )}
          </div>
          <div className="asset-other">
            <button
              type="button"
              onClick={() => pick({ kind: "cash", symbol: currency, name: "Cash" })}
            >
              <Banknote size={18} aria-hidden="true" />
              <span>
                <strong>Cash in this account</strong>
                <small>Money you haven’t invested yet</small>
              </span>
            </button>
            <button
              type="button"
              onClick={() => pick({ kind: "custom", symbol: query || "ASSET", name: query })}
            >
              <Pencil size={17} aria-hidden="true" />
              <span>
                <strong>Add it yourself</strong>
                <small>For assets without an online price</small>
              </span>
            </button>
          </div>
        </div>
      ) : (
        <>
          {!holding && (
            <div className="full asset-chosen">
              <span className="asset-code" data-kind={choice.kind} aria-hidden="true">
                {choice.kind === "cash" ? (
                  <Banknote size={17} />
                ) : choice.kind === "custom" ? (
                  <Pencil size={16} />
                ) : (
                  assetCode(choice).slice(0, 4)
                )}
              </span>
              <span className="asset-name">
                <strong>{choice.kind === "custom" ? "Your own asset" : choice.name}</strong>
                <small>
                  {choice.kind === "cash"
                    ? "Not invested yet"
                    : choice.kind === "custom"
                      ? "You keep its price up to date"
                      : `${assetCode(choice)} · ${choice.detail}`}
                </small>
              </span>
              <button type="button" className="button quiet" onClick={() => setChoice(null)}>
                Change
              </button>
            </div>
          )}
          {existing && (
            <p className="full asset-note">
              <CircleAlert size={17} aria-hidden="true" />
              <span>
                {choice.kind === "cash" ? `${choice.symbol} cash` : choice.name} is already in this
                account. Select it in the list to change the amount.
              </span>
            </p>
          )}
          {choice.kind === "custom" && (
            <Field label="Name" full>
              <input name="name" defaultValue={choice.name} maxLength={100} required />
            </Field>
          )}
          {choice.kind === "cash" && !holding && (
            <Field label="Cash currency">
              <Picker
                label="Cash currency"
                value={choice.symbol}
                onValueChange={code =>
                  setChoice({
                    kind: "cash",
                    symbol: code,
                    name: code === currency ? "Cash" : code + " cash",
                  })
                }
                options={Object.entries(currencies).map(([value, label]) => ({
                  value,
                  label: value + " · " + label,
                }))}
              />
            </Field>
          )}
          <Field
            label={
              choice.kind === "cash"
                ? `Amount (${choice.symbol})`
                : lots
                  ? inLots
                    ? "Lots"
                    : "Shares"
                  : "How much you have"
            }
            hint={
              quantity && parsed
                ? `Reads as ${showQuantity(parsed)}${units}${lots && inLots ? ` (${showQuantity(String(Number(parsed) * LOT))} shares)` : ""}`
                : quantity
                  ? "Enter a number, such as 0.0125"
                  : lots
                    ? "1 lot is 100 shares"
                    : undefined
            }
          >
            <input
              name="quantity"
              inputMode="decimal"
              value={quantity}
              onChange={event => setQuantity(event.target.value)}
              placeholder={choice.kind === "crypto" ? "0.0125" : "10"}
              autoComplete="off"
              autoFocus
              required
            />
          </Field>
          {lots && (
            <div className="field">
              <span>Count in</span>
              <div
                className="mode-switch segmented"
                style={{ "--segments": 2, "--selection": inLots ? 0 : 1 } as CSSProperties}
                role="group"
                aria-label="Count in"
              >
                <button type="button" aria-pressed={inLots} onClick={() => setInLots(true)}>
                  Lots
                </button>
                <button type="button" aria-pressed={!inLots} onClick={() => setInLots(false)}>
                  Shares
                </button>
              </div>
            </div>
          )}
          {manual && (
            <Field
              label={`Price for one (${currencyLabel(currency)})`}
              hint={
                choice.kind === "custom"
                  ? undefined
                  : holding?.price
                    ? "Used until Yahoo Finance has a price"
                    : "Yahoo Finance has no price for this yet"
              }
            >
              <input
                name="price"
                inputMode="decimal"
                defaultValue={holding?.price_source === "manual" ? (holding.price ?? "") : ""}
                required={choice.kind === "custom"}
                autoComplete="off"
              />
            </Field>
          )}
          {choice.kind !== "cash" && (
            <Field
              label={`What you paid in total (${currencyLabel(currency)}, optional)`}
              hint="Shows your gain or loss"
            >
              <MoneyInput
                currency={currency}
                name="cost"
                defaultValue={
                  holding?.cost_minor != null ? amountText(holding.cost_minor, currency) || "0" : ""
                }
              />
            </Field>
          )}
          {!holding && !owned.length && (
            <p className="full muted">
              This account’s estimate becomes the total of its assets, so add everything it holds,
              including cash.
            </p>
          )}
          {holding && (
            <div className="full asset-edit-foot">
              {holding.priced_at && isFetched(holding) && (
                <p className="muted">
                  {showPrice(unitPrice(holding)!, currency)} each
                  {priceRoute(holding, currency) && `, from ${priceRoute(holding, currency)}`}.
                  Checked amount on {dayLabel(holding.updated_on)}.
                </p>
              )}
              <button type="button" className="button danger quiet" onClick={onDelete}>
                Remove from this account
              </button>
            </div>
          )}
        </>
      )}
    </TaskForm>
  );
}
