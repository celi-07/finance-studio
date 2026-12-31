import type { Collection, Workspace } from "@/lib/ledger";

export type Save = <K extends Collection>(collection: K, rows: Workspace[K]) => Promise<void>;
