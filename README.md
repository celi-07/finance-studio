# Finance Studio

A free personal finance tracker for spending, income, claims and investments, in 20 currencies. Keep personal and business records in separate sheets, then see the whole month on one screen.

**[Open Finance Studio](https://finance-studio.whiteeorangee.com)** · [Try the AI demo](https://finance-studio.whiteeorangee.com/ai-demo)

[![Watch the 80-second Finance Studio tour](public/product-tour/poster.jpg)](https://finance-studio.whiteeorangee.com/#product-tour)

[Watch the 80-second tour](https://finance-studio.whiteeorangee.com/#product-tour)

## What it does

- **Overview** shows your cash balance, income, spending and what people owe you, by month, year or all time.
- **Entries** takes a form, a pasted spreadsheet or a sentence like “coffee 45k from BCA”.
- **Claims** splits shared expenses by person and tracks part payments.
- **Invest** records contributions, withdrawals and valuations, or lists the coins, shares and cash in each account and updates their prices from Yahoo Finance.
- **Assistant** answers common questions on your device, in English or Indonesian. Harder questions and bank statements go to the AI, and you review every entry before it is saved.
- **PDF statements** export from Overview, Entries, Claims and Invest. Each currency keeps its own totals, and dates use Jakarta time.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="public/landing/overview-dark-1680.webp">
  <img src="public/landing/overview-light-1680.webp" alt="The Overview screen with a cash balance, cash movement and a spending breakdown">
</picture>

<table>
  <tr>
    <td width="74%"><picture><source media="(prefers-color-scheme: dark)" srcset="public/landing/entries-dark-1680.webp"><img src="public/landing/entries-light-1680.webp" alt="The Entries screen, grouped by day"></picture></td>
    <td><picture><source media="(prefers-color-scheme: dark)" srcset="public/landing/phone-dark.webp"><img src="public/landing/phone-light.webp" alt="Overview on a phone"></picture></td>
  </tr>
</table>

All screens show fictional records. There is also a [mobile app](https://github.com/celi-07/finance-studio-mobile) that shares the same account.

## Run it locally

You need Node.js 22.13 or later.

```sh
npm ci
npm run dev
```

Open the address it prints. Leave the Supabase settings blank to use the demo, which keeps its fictional records in your browser. **Settings → Demo data** exports or resets them. To use real accounts, follow [Set up and host](docs/setup.md).

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the development server |
| `npm test` | Runs the tests |
| `npm run lint` | Checks the code style |
| `npx tsc --noEmit` | Checks the types |
| `npx next build` | Makes the production build that Vercel uses |

## Find your way around

| Folder | What is in it |
| --- | --- |
| `app/page.tsx`, `app/ai-demo`, `app/privacy`, `app/api` | Next.js routes. They stay thin and open a screen |
| `app/screens/Ledger` | The signed-in app, with a folder for each screen inside it: Overview, Transactions, Reimbursements, Investments, Assistant and Settings |
| `app/screens/Welcome` | The landing page: 3D coin scene, step-by-step scrolling and the on-page assistant |
| `app/screens/Auth`, `AIDemo`, `Privacy` | Sign-in, the public AI demo and the privacy policy |
| `app/components` | Parts that several screens share, such as dialogs, pickers and the 3D loading screen |
| `app/lib` | Totals, statements, the assistant and Supabase access |
| `app/styles` | The styles, imported in order by `app/globals.css` |
| `supabase` | Database migrations and email templates |
| `tests` | Tests for totals, statements and the assistant |

The app is built with Next.js, React, TypeScript, Supabase and three.js. Motion and 3D switch off for people who ask their device to reduce motion, and the landing page falls back to still pictures without WebGL.

## Deploy

`main` is for development. Vercel deploys the `vercel` branch to production, so release by opening a pull request from `main` into `vercel`.

## Guides

- [Set up and host](docs/setup.md): Supabase, sign-in, emails, search and the daily keep-alive
- [Using Finance Studio](docs/using.md): how totals work, reporting periods, PDFs and spreadsheet entry
- [The assistant](docs/assistant.md): how it answers, limits, and the public AI demo
- [Personal AI connections](docs/personal-ai.md): using your own API key
