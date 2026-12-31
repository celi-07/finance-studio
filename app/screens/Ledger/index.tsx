"use client";

import { useEffect, useRef, useState } from "react";
import {
  CircleAlert,
  Download,
  Layers3,
  Plus,
  Sheet,
  ShieldCheck,
  WalletCards,
} from "lucide-react";
import { Brand } from "@/components/Brand";
import { Empty } from "@/components/Empty";
import { FreshEntries } from "@/components/FreshEntries";
import { LoadingScreen } from "@/components/LoadingScreen";
import { Picker } from "@/components/Picker";
import { type PeriodMode, ReportingPeriod } from "@/components/Picker/ReportingPeriod";
import { TaskForm } from "@/components/TaskForm";
import type { PersonalAIConfig } from "@/lib/ai-provider-config";
import { prepareWorkspacePreview, type WorkspacePreview } from "@/lib/ai-workspace";
import { createDemo, demoMonth, exportDemo, readDemo, writeDemo } from "@/lib/demo";
import { holdingsValuation } from "@/lib/holdings";
import {
  accountCurrency,
  accountName,
  activeFields,
  type Activity,
  type Collection,
  type Currency,
  currencyForAccount,
  dayLabel,
  defaultCurrency,
  emptyWorkspace,
  type Entry,
  entryClaims,
  type Field as Definition,
  type FinanceBook,
  type Holding,
  inPeriod,
  isCurrency,
  type Kind,
  money,
  paymentKey,
  today,
  withoutFinanceSheet,
  type Workspace,
  workspaceForBook,
  workspaceForCurrency,
} from "@/lib/ledger";
import { readVerificationClaims } from "@/lib/ledger-auth";
import {
  ConflictError,
  deleteCloud,
  deleteCloudSheet,
  getSupabase,
  loadCloud,
  saveCloud,
} from "@/lib/ledger-cloud";
import type { CloudConfig } from "@/lib/ledger-cloud-config";
import { fetchPrices } from "@/lib/prices";
import { RETURNING_COOKIE } from "@/lib/site";
import { downloadStatement } from "@/lib/statement";
import { AuthScreen } from "@/screens/Auth";
import { VerifyEmail } from "@/screens/Auth/VerifyEmail";
import { EntryAssistant } from "@/screens/Ledger/Assistant";
import { ConflictDialog } from "@/screens/Ledger/ConflictDialog";
import { EntryDialog } from "@/screens/Ledger/EntryDialog";
import { Investments } from "@/screens/Ledger/Investments";
import { HoldingDialog } from "@/screens/Ledger/Investments/HoldingDialog";
import type { PriceProblems } from "@/screens/Ledger/Investments/holdingText";
import { ValueDialog } from "@/screens/Ledger/Investments/ValueDialog";
import { Overview } from "@/screens/Ledger/Overview";
import { ActivityCalendar } from "@/screens/Ledger/Overview/ActivityCalendar";
import { CombinedOverview } from "@/screens/Ledger/Overview/CombinedOverview";
import { GoalDialog } from "@/screens/Ledger/Overview/GoalDialog";
import { SavingsGoals } from "@/screens/Ledger/Overview/SavingsGoals";
import { Reimbursements } from "@/screens/Ledger/Reimbursements";
import { ReceiptDialog } from "@/screens/Ledger/Reimbursements/ReceiptDialog";
import { ReceiptDetails } from "@/screens/Ledger/Reimbursements/ReceiptDetails";
import { Settings } from "@/screens/Ledger/Settings";
import { BookDialog } from "@/screens/Ledger/Settings/BookDialog";
import { DeleteSheetDialog } from "@/screens/Ledger/Settings/DeleteSheetDialog";
import { FinanceGuide } from "@/screens/Ledger/Settings/FinanceGuide";
import { ManagementDialog } from "@/screens/Ledger/Settings/ManagementDialog";
import { SheetActions } from "@/screens/Ledger/Settings/SheetActions";
import { Transactions } from "@/screens/Ledger/Transactions";
import { filterActivity, type Filters } from "@/screens/Ledger/Transactions/filters";
import { WelcomePage } from "@/screens/Welcome";
import { BalanceUpdateDialog } from "./BalanceUpdateDialog";
import type { Panel } from "./panel";
import { personalSheet, type Route, routes } from "./routes";
import { Sidebar } from "./Sidebar";

export default function LedgerApp({
  cloud,
  welcomeFirst,
}: {
  cloud: CloudConfig | null;
  welcomeFirst: boolean;
}) {
  const configured = cloud !== null;
  const [route, setRoute] = useState<Route>("overview");
  const [month, setMonth] = useState(() => (configured ? today().slice(0, 7) : demoMonth()));
  const [periodMode, setPeriodMode] = useState<PeriodMode>("month");
  const period = periodMode === "month" ? month : periodMode === "year" ? month.slice(0, 4) : "all";
  const reportingPage = route !== "settings" && route !== "assistant";
  const [preferredCurrency, setPreferredCurrency] = useState<Currency>(defaultCurrency);
  const [bookId, setBookId] = useState("");
  const [allSheets, setAllSheets] = useState(true);
  const [allCurrencies, setAllCurrencies] = useState(true);
  const [showAccess, setShowAccess] = useState(false);
  const [returnError, setReturnError] = useState(false);
  const [data, setData] = useState<Workspace>(emptyWorkspace);
  const sheets = [{ id: "", name: "Personal" }, ...data.finance_books];
  const currentSheet = sheets.find(sheet => sheet.id === bookId) ?? sheets[0];
  const bookData = workspaceForBook(data, currentSheet.id);
  const showingAllSheets = route === "overview" && allSheets;
  const reportBase = showingAllSheets ? data : bookData;
  const availableCurrencies = Array.from(new Set(reportBase.accounts.map(accountCurrency))).sort();

  const currency = availableCurrencies.includes(preferredCurrency)
    ? preferredCurrency
    : (availableCurrencies[0] ?? defaultCurrency);

  const showingAllCurrencies =
    route === "overview" && allCurrencies && availableCurrencies.length > 1;

  const combinedSheets = showingAllSheets && sheets.length > 1;
  const reportData = workspaceForCurrency(reportBase, currency);

  const cashCurrencies = Array.from(
    new Set(
      bookData.accounts.filter(account => account.kind !== "investment").map(accountCurrency),
    ),
  );

  const goalCurrencies = Array.from(
    new Set([...availableCurrencies, ...reportBase.savings_goals.map(goal => goal.currency)]),
  ).sort();

  const dataRef = useRef(data);
  const [loading, setLoading] = useState(true);
  const [signedIn, setSignedIn] = useState(false);
  const [assistantIdentity, setAssistantIdentity] = useState("demo");
  const [assistantOwner, setAssistantOwner] = useState<string | null>(null);

  const [personalAI, setPersonalAI] = useState<{
    identity: string;
    config: PersonalAIConfig;
  } | null>(null);

  const [signedInEmail, setSignedInEmail] = useState("");
  const owner = useRef<string | null>(null);
  const [verification, setVerification] = useState<{ id: string; email: string } | null>(null);
  const saving = useRef(false);
  const [recovery, setRecovery] = useState(false);
  const [problem, setProblem] = useState("");
  const [notice, setNotice] = useState("");
  const [fresh, setFresh] = useState<ReadonlySet<string>>(new Set());
  const [panel, setPanel] = useState<Panel | null>(null);
  const [pricing, setPricing] = useState<readonly string[]>([]);
  const [priceProblems, setPriceProblems] = useState<PriceProblems>({});
  const [exporting, setExporting] = useState(false);
  const [conflict, setConflict] = useState("");
  const [filters, setFilters] = useState<Filters>({ search: "", kind: "", account: "" });

  const [personFilter, setPersonFilter] = useState<{
    sheet: string;
    currency: Currency;
    people: string[];
  }>();

  const selectedPeople =
    personFilter?.sheet === currentSheet.id && personFilter.currency === currency
      ? personFilter.people
      : [];

  function update(next: Workspace) {
    dataRef.current = next;
    setData(next);
  }

  function errorText(error: unknown) {
    return error instanceof Error ? error.message : "Something went wrong. Try again.";
  }

  useEffect(() => {
    const read = () => {
      const hash = window.location.hash.slice(1);
      if (!hash || Object.hasOwn(routes, hash)) {
        setRoute((hash || "overview") as Route);
      }
    };

    read();
    const url = new URL(window.location.href);

    const recoveryNotice =
      url.searchParams.has("error") || url.hash.startsWith("#error=")
        ? setTimeout(() => {
            setShowAccess(true);
            setReturnError(true);
            window.history.replaceState(null, "", "/");
          }, 0)
        : undefined;

    window.addEventListener("hashchange", read);
    return () => {
      window.removeEventListener("hashchange", read);
      clearTimeout(recoveryNotice);
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    let sessionKey: string | undefined;
    let recovering = false;
    if (!cloud) {
      const timer = setTimeout(() => {
        if (!mounted) {
          return;
        }
        try {
          update(readDemo());
        } catch (error) {
          setProblem(errorText(error));
        }
        setLoading(false);
      }, 0);

      return () => {
        mounted = false;
        clearTimeout(timer);
      };
    }
    try {
      const supabase = getSupabase(cloud);

      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((event, session) => {
        if (!mounted) {
          return;
        }
        const user = session?.user ?? null;
        document.cookie = `${RETURNING_COOKIE}=1; Path=/; SameSite=Lax; Max-Age=${user ? 31536000 : 0}`;
        const proof = session ? readVerificationClaims(session.access_token) : null;
        if (!session) {
          recovering = false;
        }
        if (event === "PASSWORD_RECOVERY" && user && cloud.authMode !== "oauth") {
          recovering = true;
        }
        const nextOwner = !recovering && proof?.verified && user ? user.id : null;

        const nextKey = proof
          ? proof.id + (recovering ? ":recover" : proof.verified ? ":verified" : ":pending")
          : user
            ? user.id + ":invalid"
            : "";

        if (nextKey === sessionKey) {
          return;
        }
        sessionKey = nextKey;
        setAssistantIdentity(nextKey);
        setAssistantOwner(nextOwner);
        setPersonalAI(null);
        setSignedInEmail(nextOwner ? (user?.email ?? "") : "");
        owner.current = nextOwner;
        setRecovery(recovering);
        setVerification(
          !recovering && !nextOwner && proof?.email ? { id: proof.id, email: proof.email } : null,
        );
        setSignedIn(Boolean(nextOwner));
        setBookId("");
        setAllSheets(true);
        setAllCurrencies(true);
        setPeriodMode("month");
        setPreferredCurrency(defaultCurrency);
        setFilters({ search: "", kind: "", account: "" });
        setPersonFilter(undefined);
        update(emptyWorkspace);
        setPanel(null);
        setProblem("");
        setNotice("");
        if (!nextOwner) {
          if (user && !recovering && !proof?.email) {
            setProblem(
              "This sign-in has no email address to verify. Sign out and choose an account with an email address.",
            );
          }
          setLoading(false);
          return;
        }
        setLoading(true);
        setTimeout(() => {
          loadCloud(supabase, nextOwner)
            .then(workspace => {
              if (mounted && sessionKey === nextKey) {
                update(workspace);
              }
            })
            .catch(() => {
              if (mounted && sessionKey === nextKey) {
                setProblem("Couldn’t load your records. Try again in a moment.");
              }
            })
            .finally(() => {
              if (mounted && sessionKey === nextKey) {
                setLoading(false);
              }
            });
        }, 0);
      });

      return () => {
        mounted = false;
        subscription.unsubscribe();
      };
    } catch {
      const timer = setTimeout(() => {
        if (mounted) {
          setProblem("Couldn’t connect to Finance Studio. Try again in a moment.");
          setLoading(false);
        }
      }, 0);

      return () => {
        mounted = false;
        clearTimeout(timer);
      };
    }
  }, [cloud]);

  useEffect(() => {
    if (!fresh.size) {
      return;
    }
    const timer = setTimeout(() => setFresh(new Set()), 1600);
    return () => clearTimeout(timer);
  }, [fresh]);

  useEffect(() => {
    if (!notice) {
      return;
    }
    const timer = setTimeout(() => setNotice(""), 4800);
    return () => clearTimeout(timer);
  }, [notice]);

  function navigate(next: Route) {
    setRoute(next);
    if (window.location.hash !== "#" + next) {
      window.history.pushState(null, "", "#" + next);
    }
    window.scrollTo({ top: 0 });
  }

  function selectSheet(id: string) {
    setAllSheets(id === "all");
    if (id !== "all") {
      setBookId(id);
    }
    setFilters({ search: "", kind: "", account: "" });
  }

  function openEntry(kind?: Kind, investment?: string, bulk?: boolean) {
    if (!bookData.accounts.some(account => !account.archived && account.kind !== "investment")) {
      navigate("settings");
      setNotice("Add a bank account, wallet or cash balance to record your first entry.");
      setPanel({ type: "manage", edit: { collection: "accounts" } });
      return;
    }
    setPanel({ type: "entry", kind, preset: investment, bulk });
  }

  function openActivity(row: Activity) {
    const sourceSheet =
      data.accounts.find(account => account.id === row.accountId)?.ledger_id ?? "";

    setBookId(sourceSheet);
    if (row.balanceUpdate) {
      setPanel({ type: "balance", original: row.balanceUpdate });
    } else if (row.entry) {
      setPanel({ type: "entry", original: row.entry });
    } else if (row.receipt) {
      setPanel({ type: "receipt", receipt: row.receipt });
    }
  }

  /** Throws the error on, after offering a refresh when this page has old data. */
  function reportConflict(error: unknown): never {
    if (error instanceof ConflictError) {
      setConflict(error.message);
    }
    throw error;
  }

  /** Loads the latest records without reloading the page, so assistant drafts stay. */
  async function refresh() {
    const currentOwner = owner.current;
    if (!cloud || !currentOwner) {
      return;
    }
    if (saving.current) {
      throw Error("Another change is being saved. Try again in a moment.");
    }
    saving.current = true;
    try {
      const latest = await loadCloud(getSupabase(cloud), currentOwner);
      if (currentOwner === owner.current) {
        update(latest);
        setPanel(null);
        setProblem("");
        setConflict("");
        setNotice("Latest version loaded");
      }
    } finally {
      saving.current = false;
    }
  }

  async function save<K extends Collection>(collection: K, rows: Workspace[K]) {
    if (saving.current) {
      throw Error("Another change is being saved. Try again in a moment.");
    }
    const currentOwner = owner.current;
    if (configured && !currentOwner) {
      throw Error("Sign in before saving changes.");
    }
    saving.current = true;
    try {
      const { saved, error } =
        cloud && currentOwner
          ? await saveCloud(
              getSupabase(cloud),
              currentOwner,
              collection,
              rows,
              dataRef.current[collection],
            )
          : { saved: rows, error: undefined };

      if (currentOwner !== owner.current) {
        throw Error("Your account changed while saving. Reopen the entry.");
      }
      const ids = new Set(saved.map(row => row.id));

      const next = {
        ...dataRef.current,
        [collection]: [...dataRef.current[collection].filter(row => !ids.has(row.id)), ...saved],
      };

      if (!configured) {
        writeDemo(next);
      }
      update(next);
      if (error) {
        throw error;
      }
      if (collection === "transactions") {
        setFresh(ids);
      }
      setNotice(rows.length === 1 ? "Changes saved" : rows.length + " changes saved");
    } catch (error) {
      reportConflict(error);
    } finally {
      saving.current = false;
    }
  }

  /** Saves today's account value from its assets, but only when every asset has a price. */
  async function saveHoldingsValue(accountId: string) {
    const account = dataRef.current.accounts.find(row => row.id === accountId);
    if (!account || account.archived || account.opening_date > today()) {
      return false;
    }

    const valuation = holdingsValuation(
      dataRef.current,
      accountId,
      accountCurrency(account),
      crypto.randomUUID(),
    );

    if (valuation) {
      await save("investment_valuations", [valuation]);
    }
    return Boolean(valuation);
  }

  async function updatePrices(accountIds: string[]) {
    if (pricing.length) {
      return;
    }
    setPricing(accountIds);
    setProblem("");
    try {
      let saved = 0,
        trouble = "",
        failures = 0;

      for (const accountId of accountIds) {
        const holdings = dataRef.current.investment_holdings.filter(
            row => row.account_id === accountId,
          ),
          account = dataRef.current.accounts.find(row => row.id === accountId);

        if (!holdings.length || !account) {
          continue;
        }

        const { updated, failed, problem } = await fetchPrices(
          cloud,
          holdings,
          accountCurrency(account),
        );

        // Someone may have changed an amount or removed an asset while prices were on their way.
        const latest = new Map(dataRef.current.investment_holdings.map(row => [row.id, row]));

        const rows = updated.flatMap(row => {
          const now = latest.get(row.id);
          return now
            ? [
                {
                  ...now,
                  price: row.price,
                  price_currency: row.price_currency,
                  rate: row.rate,
                  priced_at: row.priced_at,
                  price_source: row.price_source,
                },
              ]
            : [];
        });

        if (rows.length) {
          await save("investment_holdings", rows);
        }
        setPriceProblems(current => ({
          ...current,
          [accountId]: failed.map(({ holding, reason }) => ({ id: holding.id, reason })),
        }));
        if (await saveHoldingsValue(accountId)) {
          saved++;
        }
        trouble ||= problem;
        failures += failed.length;
      }
      if (trouble) {
        setProblem(trouble + " Your last saved prices are still shown.");
      }
      setNotice(failures ? "Some prices couldn’t be updated" : saved ? "Prices updated" : "");
    } catch (error) {
      setProblem(errorText(error));
    } finally {
      setPricing([]);
    }
  }

  async function saveHolding(holding: Holding) {
    await save("investment_holdings", [holding]);
    void updatePrices([holding.account_id]);
  }

  async function removeHolding(holding: Holding) {
    await removeRecord("investment_holdings", holding.id, "Asset removed");
    await saveHoldingsValue(holding.account_id);
  }

  async function removeEntry(entry: Entry) {
    if (
      dataRef.current.reimbursement_receipts.some(
        row => row.expense_id === entry.id || row.income_entry_id === entry.id,
      )
    ) {
      throw Error(
        "Remove or unlink the associated reimbursement payments before deleting this entry.",
      );
    }
    await removeRecord("transactions", entry.id, "Entry deleted");
  }

  async function saveAssistantChange(preview: WorkspacePreview) {
    const validated = prepareWorkspacePreview(dataRef.current, currentSheet.id, preview.action);
    if (validated.remove) {
      await removeRecord(
        "reimbursement_receipts",
        validated.remove.id,
        "Reimbursement payment undone",
        validated.remove.paymentGroup,
      );
    } else {
      await save(validated.collection, validated.rows);
    }
  }

  async function removeRecord(
    collection:
      | "transactions"
      | "reimbursement_receipts"
      | "balance_updates"
      | "investment_holdings"
      | "savings_goals",
    id: string,
    message: string,
    paymentGroup?: string,
  ) {
    if (saving.current) {
      throw Error("Another change is being saved. Try again in a moment.");
    }
    const currentOwner = owner.current;
    if (configured && !currentOwner) {
      throw Error("Sign in before deleting.");
    }
    saving.current = true;
    try {
      if (cloud && currentOwner) {
        const original = dataRef.current[collection].find(row => row.id === id) ?? { id };
        await deleteCloud(getSupabase(cloud), currentOwner, collection, original, paymentGroup);
      }
      if (currentOwner !== owner.current) {
        throw Error("Your account changed while deleting.");
      }

      const next = {
        ...dataRef.current,
        [collection]: dataRef.current[collection].filter(row =>
          paymentGroup
            ? !("payment_group_id" in row && row.payment_group_id === paymentGroup)
            : row.id !== id,
        ),
      };

      if (!configured) {
        writeDemo(next);
      }
      update(next);
      setNotice(message);
    } catch (error) {
      reportConflict(error);
    } finally {
      saving.current = false;
    }
  }

  const currentReceipt =
    panel?.type === "receipt" || panel?.type === "delete-receipt" ? panel.receipt : null;

  const paymentRows = currentReceipt
    ? data.reimbursement_receipts.filter(row => paymentKey(row) === paymentKey(currentReceipt))
    : [];

  const paymentAmount = paymentRows.reduce((sum, row) => sum + row.amount_minor, 0);
  const groupedPayment = paymentRows.length > 1;

  const receiptExpense =
    currentReceipt && data.transactions.find(entry => entry.id === currentReceipt.expense_id);

  const receiptPerson =
    receiptExpense &&
    currentReceipt &&
    entryClaims(receiptExpense).find(
      person => person.id === (currentReceipt.claim_id ?? receiptExpense.id),
    );

  async function removeSheet(book: FinanceBook) {
    if (saving.current) {
      throw Error("Another change is being saved. Try again in a moment.");
    }
    const currentOwner = owner.current;
    if (configured && !currentOwner) {
      throw Error("Verify your email before deleting a sheet.");
    }
    saving.current = true;
    try {
      if (cloud && currentOwner) {
        await deleteCloudSheet(getSupabase(cloud), book);
      }
      if (currentOwner !== owner.current) {
        throw Error("Your account changed while deleting.");
      }
      const next = withoutFinanceSheet(dataRef.current, book.id);
      if (!configured) {
        writeDemo(next);
      }
      update(next);
      selectSheet("");
      setNotice("Sheet deleted");
    } finally {
      saving.current = false;
    }
  }

  async function moveField(field: Definition, direction: number) {
    const ordered = activeFields(bookData);
    const index = ordered.findIndex(row => row.id === field.id);
    const other = ordered[index + direction];
    if (!other) {
      return;
    }
    try {
      await save("field_definitions", [
        { ...field, position: other.position },
        { ...other, position: field.position },
      ]);
    } catch (error) {
      setProblem(errorText(error));
    }
  }

  async function makePdf() {
    if (exporting || route === "settings" || route === "assistant") {
      return;
    }
    setExporting(true);
    setProblem("");
    try {
      const activity =
        route === "transactions" && (filters.search || filters.kind || filters.account)
          ? filterActivity(reportData, period, filters, currency)
          : undefined;

      const people = route === "reimbursements" ? selectedPeople : undefined;
      await downloadStatement(
        showingAllCurrencies ? reportBase : reportData,
        period,
        currency,
        !configured,
        route,
        showingAllSheets ? "All sheets" : currentSheet.name,
        { activity, people, currencies: showingAllCurrencies ? availableCurrencies : undefined },
      );
      setNotice("Statement downloaded");
    } catch (error) {
      setProblem(errorText(error));
    } finally {
      setExporting(false);
    }
  }

  async function signOut() {
    if (!cloud) {
      return;
    }
    try {
      const { error } = await getSupabase(cloud).auth.signOut({ scope: "local" });
      if (error) {
        throw error;
      }
      setShowAccess(false);
      setReturnError(false);
    } catch {
      setProblem("Couldn’t sign out. Try again in a moment.");
    }
  }

  if (cloud && verification) {
    return (
      <VerifyEmail
        key={verification.id}
        cloud={cloud}
        email={verification.email}
        onSignOut={signOut}
        signOutProblem={problem}
      />
    );
  }
  if (cloud && (recovery || (!loading && !signedIn && !problem && showAccess))) {
    return (
      <AuthScreen
        cloud={cloud}
        recovery={recovery}
        returnError={returnError}
        onBack={() => {
          setShowAccess(false);
          setReturnError(false);
        }}
        onRecovered={async () => {
          const { error } = await getSupabase(cloud).auth.signOut({ scope: "local" });
          if (error) {
            throw error;
          }
          setShowAccess(true);
          window.history.replaceState(null, "", "/");
        }}
      />
    );
  }
  // Signed-out visitors and search engines get the landing page in the first response, before the session check.
  if (
    (!configured && !showAccess) ||
    (configured && !signedIn && !problem && (!loading || (welcomeFirst && !showAccess)))
  ) {
    return <WelcomePage demo={!configured} onStart={() => setShowAccess(true)} />;
  }
  if (configured && !problem && (loading || !signedIn)) {
    return (
      <FreshEntries.Provider value={fresh}>
        <LoadingScreen key="loading" />
      </FreshEntries.Provider>
    );
  }
  if (configured && (loading || !signedIn || (problem && data === emptyWorkspace))) {
    return (
      <main className="auth-screen">
        <section className="panel auth-panel">
          <Brand />
          <Empty
            title="Couldn’t load your records"
            description={problem}
            action={
              <div className="button-line">
                <button className="button secondary" onClick={() => window.location.reload()}>
                  Try again
                </button>
                <button className="button quiet" onClick={signOut}>
                  Sign out
                </button>
              </div>
            }
          />
        </section>
      </main>
    );
  }

  const page = routes[route];
  const close = () => setPanel(null);
  return (
    <FreshEntries.Provider value={fresh}>
      <LoadingScreen key="loading" leaving />
      <div className="app-shell" data-route={route}>
        <a className="skip-link" href="#main-content">
          Skip to content
        </a>
        <Sidebar route={route} navigate={navigate} />
        <main className="main-content" id="main-content">
          <div className="page">
            <header className="page-heading" key={"heading-" + route}>
              <div className="page-title">
                <h1>{page.label}</h1>
                {page.caption && <p>{page.caption}</p>}
              </div>
              <div className={"header-actions" + (reportingPage ? " reporting-actions" : "")}>
                <div className="report-sheet">
                  <Picker
                    label="Finance sheet"
                    icon={Layers3}
                    value={showingAllSheets ? "all" : currentSheet.id || personalSheet}
                    options={[
                      ...(route === "overview" ? [{ value: "all", label: "All sheets" }] : []),
                      ...sheets.map(sheet => ({
                        value: sheet.id || personalSheet,
                        label: sheet.name,
                      })),
                    ]}
                    onValueChange={value => selectSheet(value === personalSheet ? "" : value)}
                  />
                </div>
                {reportingPage && (
                  <ReportingPeriod
                    value={month}
                    mode={periodMode}
                    onChange={setMonth}
                    onModeChange={setPeriodMode}
                  />
                )}
                {reportingPage && availableCurrencies.length > 1 && (
                  <div className="report-currency">
                    <Picker
                      label="Reporting currency"
                      value={showingAllCurrencies ? "all" : currency}
                      options={[
                        ...(route === "overview"
                          ? [{ value: "all", label: "All currencies" }]
                          : []),
                        ...availableCurrencies.map(code => ({ value: code, label: code })),
                      ]}
                      onValueChange={code => {
                        setAllCurrencies(code === "all");
                        if (isCurrency(code)) {
                          setPreferredCurrency(code);
                        }
                        setFilters(previous => ({ ...previous, account: "" }));
                      }}
                    />
                  </div>
                )}
                {reportingPage && (
                  <button
                    className="button secondary report-export"
                    aria-label={exporting ? "Preparing PDF" : "Download PDF"}
                    title={
                      showingAllCurrencies
                        ? "Download an overview PDF with a separate section for each currency"
                        : "Download this report as a PDF"
                    }
                    onClick={makePdf}
                    disabled={exporting || loading}
                  >
                    <Download size={17} />
                    <span className="desktop-export">
                      {exporting ? "Preparing…" : "Download PDF"}
                    </span>
                    <span className="compact-export" aria-hidden="true">
                      {exporting ? "Saving…" : "PDF"}
                    </span>
                  </button>
                )}
                {route === "transactions" && (
                  <button
                    className="button secondary sheet-action"
                    onClick={() => openEntry(undefined, undefined, true)}
                  >
                    <Sheet size={17} /> Spreadsheet
                  </button>
                )}
                {!loading &&
                  (route === "overview" || route === "transactions") &&
                  reportBase.accounts.some(
                    account => !account.archived && account.opening_date <= today(),
                  ) && (
                    <button
                      className="button secondary balance-action"
                      onClick={() => setPanel({ type: "balance", allSheets: showingAllSheets })}
                    >
                      <WalletCards size={17} /> Record balance
                    </button>
                  )}
                {route === "settings" ? (
                  <SheetActions
                    currentSheet={currentSheet}
                    setPanel={setPanel}
                    configured={configured}
                    signedInEmail={signedInEmail}
                    signOut={signOut}
                  />
                ) : (
                  reportingPage &&
                  !combinedSheets && (
                    <button className="button primary" onClick={() => openEntry()}>
                      <Plus size={19} /> Add entry
                    </button>
                  )
                )}
              </div>
            </header>
            {problem && (
              <div className="form-message error" role="alert">
                <CircleAlert size={18} />
                {problem}
                <button className="button quiet" onClick={() => setProblem("")}>
                  Dismiss
                </button>
              </div>
            )}
            <div className="page-content" key={"content-" + route}>
              {!loading &&
                route === "overview" &&
                (combinedSheets || showingAllCurrencies ? (
                  <CombinedOverview
                    workspace={reportBase}
                    period={period}
                    currencies={showingAllCurrencies ? availableCurrencies : [currency]}
                    allSheets={combinedSheets}
                    onOpenSheet={selectSheet}
                  />
                ) : (
                  <Overview
                    workspace={reportData}
                    period={period}
                    currency={currency}
                    onBrowse={() => navigate("transactions")}
                    onOpen={openActivity}
                    onAdd={() => openEntry()}
                  />
                ))}
              {!loading && route === "overview" && (
                <div
                  className={periodMode === "month" ? "planning-grid" : "planning-grid goals-only"}
                >
                  {periodMode === "month" && (
                    <ActivityCalendar
                      workspace={reportBase}
                      month={month}
                      currency={currency}
                      choices={showingAllCurrencies ? availableCurrencies : undefined}
                      onOpen={openActivity}
                    />
                  )}
                  <SavingsGoals
                    workspace={reportBase}
                    currencies={
                      showingAllCurrencies || availableCurrencies.length <= 1
                        ? goalCurrencies
                        : [currency]
                    }
                    onAdd={
                      !combinedSheets && cashCurrencies.length
                        ? () => setPanel({ type: "goal" })
                        : undefined
                    }
                    onEdit={goal => setPanel({ type: "goal", goal })}
                  />
                </div>
              )}
              {!loading && route === "transactions" && (
                <Transactions
                  workspace={reportData}
                  period={period}
                  currency={currency}
                  filters={filters}
                  setFilters={setFilters}
                  onOpen={openActivity}
                  onAdd={() => openEntry()}
                />
              )}
              {!loading && route === "reimbursements" && (
                <Reimbursements
                  workspace={reportData}
                  period={period}
                  currency={currency}
                  onReceive={id => setPanel({ type: "receive", id })}
                  selectedPeople={selectedPeople}
                  onPeopleChange={people =>
                    setPersonFilter({ sheet: currentSheet.id, currency, people })
                  }
                  onPayment={receipt => setPanel({ type: "receipt", receipt })}
                  onOpen={id => {
                    const entry = data.transactions.find(row => row.id === id);
                    if (entry) {
                      setPanel({ type: "entry", original: entry });
                    }
                  }}
                />
              )}
              {!loading && route === "investments" && (
                <Investments
                  workspace={reportData}
                  period={period}
                  currency={currency}
                  onEntry={openEntry}
                  onValue={id => setPanel({ type: "value", id })}
                  onBalance={accountId => setPanel({ type: "balance", accountId })}
                  onOpen={openActivity}
                  onSettings={() => navigate("settings")}
                  pricing={pricing}
                  priceProblems={priceProblems}
                  onPrices={ids => void updatePrices(ids)}
                  onHolding={(accountId, holding) =>
                    setPanel({ type: "holding", accountId, holding })
                  }
                />
              )}
              {!loading && route === "settings" && (
                <Settings
                  workspace={bookData}
                  cloud={configured}
                  onManage={edit => setPanel({ type: "manage", edit })}
                  onMove={moveField}
                  onReset={() => setPanel({ type: "reset" })}
                  onExport={() => exportDemo(data)}
                  onGuide={() => setPanel({ type: "guide" })}
                />
              )}
            </div>
            {!loading && (
              <div hidden={route !== "assistant"}>
                <EntryAssistant
                  key={assistantIdentity + ":" + currentSheet.id}
                  workspace={bookData}
                  reportWorkspace={data}
                  currency={currency}
                  cloud={cloud}
                  sheetId={currentSheet.id}
                  ownerId={assistantOwner}
                  personalAI={personalAI?.identity === assistantIdentity ? personalAI.config : null}
                  onPersonalAIChange={config =>
                    setPersonalAI(config ? { identity: assistantIdentity, config } : null)
                  }
                  onSave={async entries => {
                    await save("transactions", entries);
                  }}
                  onSaveChange={saveAssistantChange}
                />
              </div>
            )}
            <footer className="footer">
              <span>Finance Studio @whiteeorangee</span>
            </footer>
          </div>
        </main>
        {panel?.type === "entry" && (
          <EntryDialog
            workspace={bookData}
            month={month}
            currency={currency}
            original={panel.original}
            kind={panel.kind}
            preset={panel.preset}
            initialBulk={panel.bulk}
            onClose={close}
            onPayment={
              !panel.preset && (!panel.original || panel.original.kind === "income")
                ? () => setPanel({ type: "receive", incomeId: panel.original?.id })
                : undefined
            }
            onDelete={entry => setPanel({ type: "delete", entry })}
            onSave={async entries => {
              await save("transactions", entries);
              if (!panel.original && entries.length === 1) {
                setMonth(entries[0].occurred_on.slice(0, 7));
                setPreferredCurrency(currencyForAccount(bookData, entries[0].account_id));
              }
            }}
          />
        )}
        {panel?.type === "guide" && <FinanceGuide close={close} />}
        {panel?.type === "goal" && (
          <GoalDialog
            goal={panel.goal}
            sheetId={currentSheet.id}
            currencies={panel.goal ? [panel.goal.currency] : cashCurrencies}
            preferred={currency}
            close={close}
            onSave={goal => save("savings_goals", [goal])}
            onDelete={goal => setPanel({ type: "delete-goal", goal })}
          />
        )}
        {panel?.type === "delete-goal" && (
          <TaskForm
            title="Remove this goal?"
            subtitle="The set-aside amount becomes available to spend."
            close={close}
            submit={() => removeRecord("savings_goals", panel.goal.id, "Goal removed")}
            label="Remove goal"
          >
            <p className="full muted">{panel.goal.name}</p>
          </TaskForm>
        )}
        {panel?.type === "book" && (
          <BookDialog
            book={panel.book}
            books={data.finance_books}
            close={close}
            onSave={async book => {
              await save("finance_books", [book]);
              selectSheet(book.id);
            }}
          />
        )}
        {panel?.type === "delete-sheet" && (
          <DeleteSheetDialog
            book={panel.book}
            close={close}
            onDelete={() => removeSheet(panel.book)}
          />
        )}
        {panel?.type === "manage" && (
          <ManagementDialog
            workspace={bookData}
            edit={panel.edit}
            initialCurrency={currency}
            close={close}
            save={(collection, rows) =>
              save(
                collection,
                rows.map(row => ({ ...row, ledger_id: currentSheet.id || null })) as typeof rows,
              )
            }
          />
        )}
        {panel?.type === "receive" && (
          <ReceiptDialog
            workspace={bookData}
            initialClaim={panel.id}
            incomeId={panel.incomeId}
            close={close}
            save={async receipts => {
              await save("reimbursement_receipts", receipts);
              if (route === "reimbursements" && !inPeriod(receipts[0].received_on, period)) {
                setMonth(receipts[0].received_on.slice(0, 7));
              }
              setNotice(receipts[0].income_entry_id ? "Payment linked" : "Payment recorded");
            }}
          />
        )}
        {panel?.type === "holding" && (
          <HoldingDialog
            workspace={data}
            accountId={panel.accountId}
            holding={panel.holding}
            cloud={cloud}
            close={close}
            save={saveHolding}
            onDelete={() => {
              if (panel.holding) {
                setPanel({ type: "delete-holding", holding: panel.holding });
              }
            }}
          />
        )}
        {panel?.type === "delete-holding" && (
          <TaskForm
            title={`Remove ${panel.holding.name}?`}
            subtitle={accountName(data, panel.holding.account_id)}
            label="Remove asset"
            destructive
            close={close}
            submit={() => removeHolding(panel.holding)}
          >
            <p className="full">
              {data.investment_holdings.filter(row => row.account_id === panel.holding.account_id)
                .length > 1
                ? "Today’s account value becomes the total of what’s left. Earlier values stay as they were."
                : "This is the account’s last asset. Its estimate stays as it is until you add another or update the valuation."}
            </p>
          </TaskForm>
        )}
        {panel?.type === "value" && (
          <ValueDialog workspace={bookData} accountId={panel.id} close={close} save={save} />
        )}
        {panel?.type === "balance" && (
          <BalanceUpdateDialog
            workspace={panel.original || panel.allSheets ? data : bookData}
            accountId={panel.accountId}
            original={panel.original}
            month={periodMode === "month" ? month : today().slice(0, 7)}
            close={close}
            save={async update => {
              await save("balance_updates", [update]);
              setMonth(update.recorded_on.slice(0, 7));
              setPreferredCurrency(currencyForAccount(data, update.account_id));
              setNotice("Balance recorded");
            }}
            onDelete={() => {
              if (panel.original) {
                setPanel({ type: "delete-balance", update: panel.original });
              }
            }}
          />
        )}
        {panel?.type === "delete-balance" && (
          <TaskForm
            title="Delete this balance update?"
            subtitle={
              accountName(data, panel.update.account_id) +
              " · " +
              dayLabel(panel.update.recorded_on)
            }
            close={close}
            submit={() =>
              removeRecord("balance_updates", panel.update.id, "Balance update deleted")
            }
            label="Delete balance update"
            destructive
          >
            <p className="full muted">
              Balances and generated adjustments will be recalculated from the remaining records.
            </p>
          </TaskForm>
        )}
        {panel?.type === "delete" && (
          <TaskForm
            title="Delete this entry?"
            subtitle={
              panel.entry.description +
              " · " +
              money(panel.entry.amount_minor, currencyForAccount(data, panel.entry.account_id))
            }
            close={close}
            submit={() => removeEntry(panel.entry)}
            label="Delete entry"
          >
            <p className="full muted">
              This permanently removes the entry and updates the related balances.
            </p>
          </TaskForm>
        )}
        {panel?.type === "receipt" && (
          <ReceiptDetails
            data={data}
            receipt={panel.receipt}
            paymentRows={paymentRows}
            paymentAmount={paymentAmount}
            groupedPayment={groupedPayment}
            receiptExpense={receiptExpense}
            receiptPerson={receiptPerson}
            onDelete={() => setPanel({ type: "delete-receipt", receipt: panel.receipt })}
            close={close}
          />
        )}
        {panel?.type === "delete-receipt" && (
          <TaskForm
            title={panel.receipt.income_entry_id ? "Unlink this payment?" : "Delete this payment?"}
            subtitle={
              money(paymentAmount, currencyForAccount(data, panel.receipt.account_id)) +
              (groupedPayment
                ? " · " + paymentRows.length + " claims"
                : receiptPerson
                  ? " · " + receiptPerson.counterparty
                  : "")
            }
            close={close}
            label={panel.receipt.income_entry_id ? "Unlink payment" : "Delete payment"}
            submit={() =>
              removeRecord(
                "reimbursement_receipts",
                panel.receipt.id,
                panel.receipt.income_entry_id ? "Payment unlinked" : "Payment deleted",
                panel.receipt.payment_group_id ?? undefined,
              )
            }
          >
            <p className="full muted">
              {panel.receipt.income_entry_id
                ? "The original income entry will return to Transactions, and the amount owed will increase."
                : groupedPayment
                  ? "This removes the whole deposit and restores the outstanding amount on each claim."
                  : "The amount owed will increase. The cash balance is recalculated from the account’s tracking date."}
            </p>
          </TaskForm>
        )}
        {panel?.type === "reset" && (
          <TaskForm
            title="Reset demo data?"
            subtitle="This replaces the entries and settings saved in this browser with the original fictional data."
            close={close}
            label="Reset demo"
            submit={async () => {
              const fresh = createDemo();
              writeDemo(fresh);
              update(fresh);
              setBookId("");
              setAllSheets(true);
              setMonth(today().slice(0, 7));
              setPersonFilter(undefined);
              setProblem("");
              setNotice("Demo reset");
            }}
          />
        )}
        {conflict && (
          <ConflictDialog message={conflict} close={() => setConflict("")} refresh={refresh} />
        )}
        {notice && (
          <div className="toast" role="status">
            <ShieldCheck size={18} />
            {notice}
          </div>
        )}
      </div>
    </FreshEntries.Provider>
  );
}
