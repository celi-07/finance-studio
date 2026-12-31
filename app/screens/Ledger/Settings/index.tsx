"use client";

import { ArrowDown, ArrowUp, BookOpen, Download, Plus, RotateCcw } from "lucide-react";
import { accountIcons, accountTones } from "@/components/accountStyles";
import { SectionHeading } from "@/components/SectionHeading";
import {
  accountCurrency,
  activeFields,
  dayLabel,
  type Field as Definition,
  type Workspace,
} from "@/lib/ledger";
import { kindLabels, type Management, typeLabels } from "./management";
import { SettingRow } from "./SettingRow";

export function Settings({
  workspace,
  cloud,
  onManage,
  onMove,
  onReset,
  onExport,
  onGuide,
}: {
  workspace: Workspace;
  cloud: boolean;
  onManage: (edit: Management) => void;
  onMove: (field: Definition, direction: number) => void;
  onReset: () => void;
  onExport: () => void;
  onGuide: () => void;
}) {
  const ordered = activeFields(workspace);
  const fields = [...ordered, ...workspace.field_definitions.filter(field => field.archived)];

  const add = (collection: Management["collection"], label: string) => (
    <button className="button secondary" onClick={() => onManage({ collection })}>
      <Plus size={16} />
      {label}
    </button>
  );

  return (
    <div className="settings-grid">
      <section className="panel settings-panel settings-accounts">
        <SectionHeading
          title="Financial accounts"
          subtitle="Where you keep and move money"
          action={add("accounts", "Add financial account")}
        />
        {workspace.accounts.length ? (
          workspace.accounts.map(account => {
            const Icon = accountIcons[account.kind];
            return (
              <SettingRow
                key={account.id}
                label={account.name}
                detail={
                  kindLabels[account.kind] +
                  " · " +
                  accountCurrency(account) +
                  (account.archived
                    ? " · Archived"
                    : " · Tracked since " + dayLabel(account.opening_date))
                }
                glyph={
                  <span className="glyph" data-tone={accountTones[account.kind]} aria-hidden="true">
                    <Icon size={18} />
                  </span>
                }
                onEdit={() => onManage({ collection: "accounts", row: account })}
              />
            );
          })
        ) : (
          <p className="setting-empty">
            Add a bank account, wallet or cash balance to start recording transactions.
          </p>
        )}
      </section>
      <section className="panel settings-panel settings-categories">
        <SectionHeading
          title="Categories"
          subtitle="Income and spending categories"
          action={add("categories", "Add category")}
        />
        {workspace.categories.length ? (
          workspace.categories.map(category => (
            <SettingRow
              key={category.id}
              label={category.name}
              detail={
                (category.applicable_kind === "expense" ? "Expense" : "Income") +
                (category.archived ? " · Archived" : "")
              }
              glyph={<span className={"category-dot " + category.color} />}
              onEdit={() => onManage({ collection: "categories", row: category })}
            />
          ))
        ) : (
          <p className="setting-empty">Add categories to organize your entries.</p>
        )}
      </section>
      <section className="panel settings-panel">
        <SectionHeading
          title="Custom fields"
          subtitle="Fields shared by form and spreadsheet entry"
          action={add("field_definitions", "Add field")}
        />
        {fields.length ? (
          fields.map((field, index) => (
            <SettingRow
              key={field.id}
              label={field.label}
              detail={
                typeLabels[field.field_type] +
                (field.required ? " · Required" : " · Optional") +
                (field.archived ? " · Archived" : "")
              }
              onEdit={() => onManage({ collection: "field_definitions", row: field })}
            >
              {!field.archived && (
                <>
                  <button
                    className="icon-button"
                    aria-label={"Move " + field.label + " up"}
                    disabled={index === 0}
                    onClick={() => onMove(field, -1)}
                  >
                    <ArrowUp size={16} />
                  </button>
                  <button
                    className="icon-button"
                    aria-label={"Move " + field.label + " down"}
                    disabled={index === ordered.length - 1}
                    onClick={() => onMove(field, 1)}
                  >
                    <ArrowDown size={16} />
                  </button>
                </>
              )}
            </SettingRow>
          ))
        ) : (
          <p className="setting-empty">
            Add a field for references, tags or any details you track.
          </p>
        )}
      </section>
      <section className="panel settings-panel">
        <SectionHeading
          title="Reimbursement people"
          subtitle="Save names to reuse on this sheet"
          action={add("reimbursement_people", "Add person")}
        />
        {workspace.reimbursement_people.length ? (
          workspace.reimbursement_people
            .toSorted((a, b) => a.name.localeCompare(b.name))
            .map(person => (
              <SettingRow
                key={person.id}
                label={person.name}
                detail={person.archived ? "Archived" : "Saved person"}
                onEdit={() => onManage({ collection: "reimbursement_people", row: person })}
              />
            ))
        ) : (
          <p className="setting-empty">Add people you regularly ask for reimbursements.</p>
        )}
      </section>
      <section className="panel settings-panel settings-help">
        <SectionHeading
          title="How to use Finance Studio"
          subtitle="Step-by-step help for sheets, entries, and reports"
        />
        <div className="button-line">
          <button className="button secondary" onClick={onGuide}>
            <BookOpen size={16} /> Open guide
          </button>
          <a className="button quiet" href="mailto:whiteeorangee@gmail.com">
            Contact support
          </a>
        </div>
        {!cloud && (
          <div className="button-line settings-demo-actions">
            <button className="button secondary" onClick={onExport}>
              <Download size={16} /> Export demo data
            </button>
            <button className="button quiet danger" onClick={onReset}>
              <RotateCcw size={16} /> Reset demo
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
