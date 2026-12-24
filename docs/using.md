# Using Finance Studio

## Reporting periods and PDFs

Use **Month**, **Year**, or **All time** to set the reporting period on Overview, Entries, Claims and Invest. The PDF uses the same period. The activity calendar appears in Month view. Savings goals show cash and allocations as of today.

To download an A4 statement, choose a reporting period and currency and select **Download PDF**. Overview exports the full financial report. Entries exports a cash ledger with opening and closing balances. Claims exports claims and payments, and Invest exports holdings, movements, and valuations. On Entries, active filters limit the line items and entry details. Running balances and the summary still cover the full selected period and currency.

## How totals work

- In **Settings**, use **Add sheet** to keep records for a business, personal budget or investments separate. Each sheet has its own accounts, categories and custom fields. Use **All sheets** in Overview to see them together. To permanently remove a custom sheet and its records, select it in Settings, choose **Delete sheet**, then type its name.
- Choose an account currency when creating the account. Entry forms follow the selected account’s currency. Choose **All currencies** in Overview to see totals side by side, or select a currency to see its details and export a PDF. Transfers, investment movements and reimbursements link accounts in the same sheet and currency.
- Account openings affect balances. Income and spending totals come from dated transactions.
- Entries before an account's tracking date appear in monthly reports and the activity calendar. The entry does not change that account's tracked balance. For a transfer or investment movement, the rule is applied to each account independently.
- Savings goals are allocations within a sheet and currency. **Available to spend** is today's tracked cash less the amounts set aside. A goal never changes your transaction history or bank balance. Update the set-aside amount as you save, and remove the goal to release that allocation.
- Transfers between cash accounts leave aggregate cash unchanged. Investment contributions and withdrawals move value between cash and investment accounts.
- Reimbursable expenses reduce cash by the amount paid. Personal spending is the share that belongs to you. Receipts add cash and reduce the open claim separately.
- Investment estimates use the last manually entered end-of-day valuation plus later contributions minus later withdrawals. Until you enter a valuation, the contributed balance supplies the estimate.
- PDFs are generated in the browser with [Plus Jakarta Sans](https://github.com/tokotype/PlusJakartaSans). DejaVu Sans supplies fallback glyphs for scripts such as Greek and Cyrillic. For characters outside both fonts’ glyph sets, the original text remains in Finance Studio.

## Assets and prices

In **Invest**, choose **Add asset** on an investment account to list what it holds: coins, shares, funds, cash, or anything you price yourself. **Update prices** asks Yahoo Finance for every price. The total becomes the account's value for that day, so Overview, charts and PDFs follow it.

- **Currency.** Each account shows its assets in its own currency. If Yahoo Finance has no pair, such as BTC/IDR, the app uses the US dollar price and an exchange rate, and says so under the price. Shares quoted in another currency are converted the same way.
- **When a price can't be fetched.** The last price stays, with its date. If an asset has never had a price, the day's total isn't saved until you enter one, so the account is never understated.
- **Jakarta shares** can be counted in lots of 100. Search for the code, such as BBCA, and choose the Jakarta listing.
- **Contributions and withdrawals** recorded after the day you last edited an asset count as cash until you edit the assets again. On the same day, update the cash amount yourself.
- **A balance recorded for today** is used instead of the assets' total.
- Prices can be delayed. They are estimates, not what you would receive on selling.

## Spreadsheet entry

Choose **Add entry → Spreadsheet** or use **Spreadsheet** on Entries. Paste from Excel or Sheets into the first matching cell. Core columns are Date, Type, Description, Amount, Account and Category. The destination, reimbursement, notes and custom field columns follow. Use **YYYY-MM-DD** or **DD/MM/YYYY**, account and category names from the selected sheet, and each account’s currency for its amount. For example, enter **125.000,50** in IDR and **125,000.50** in USD. Each used row requires Date, Type, Description, Amount, and Account. Blank rows are skipped. Transfers need a destination, and reimbursable expenses need a payer. Custom fields are optional in spreadsheet entry. The whole batch stays open for correction when any row is invalid.

The grid opens with one blank row. Use **Add row** for one more, or the arrow beside it to add a batch. Type into cells, paste from a spreadsheet, or use the controls inside cells to choose dates and listed options. Hover over a column heading for an explanation. To fill multiple columns down together, Shift-click a range or Ctrl-click (Command-click on Mac) individual cells in the same row, then drag the corner of a selected cell. Use **Ctrl+D** or **Command+D** to copy from the row above. The Destination picker is available for transfers and investment movements.

For expenses, the form offers **None**, **Partial**, **Full amount** and **Split by person** reimbursement. In the spreadsheet, use **Reimbursement (optional)** for the amount owed back and **Amount** for the entire expense. Leave **Due date** blank when there is no deadline.
