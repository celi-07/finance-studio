"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";
import { ArrowRight, Check, FileText, MoveHorizontal } from "lucide-react";
import { currencies } from "@/lib/ledger";
import { Brand } from "./ledger-ui";
import { WelcomeTry } from "./welcome-try";

const shot = (name: string, scheme: "light" | "dark") => `/landing/${name}-${scheme}-900.webp 900w, /landing/${name}-${scheme}-1680.webp 1680w`;

/** Drag, tap or use the arrow keys to compare both appearances. */
function CompareAppearance() {
  const [split, setSplit] = useState(52);
  return <div className="compare" style={{ "--split": split + "%" } as CSSProperties}>
    <img src="/landing/entries-dark-900.webp" srcSet={shot("entries", "dark")} sizes="(max-width: 900px) 92vw, 740px" width={1680} height={1050} loading="lazy" alt="The Entries screen in dark appearance"/>
    <img className="compare-top" src="/landing/entries-light-900.webp" srcSet={shot("entries", "light")} sizes="(max-width: 900px) 92vw, 740px" width={1680} height={1050} loading="lazy" alt="The Entries screen in light appearance"/>
    <input type="range" min={0} max={100} value={split} onChange={event => setSplit(Number(event.target.value))} aria-label="Compare light and dark appearance" aria-valuetext={`${split}% light`}/>
    <span className="compare-handle" aria-hidden="true"><MoveHorizontal size={18}/></span>
  </div>;
}

export function WelcomePage({ demo, onStart }: { demo: boolean; onStart: () => void }) {
  useEffect(() => {
    if (window.location.hash === "#product-tour") document.getElementById("product-tour")?.scrollIntoView();
  }, []);
  const start = <button className="button primary large" onClick={onStart}>{demo ? "Try the demo" : "Get started free"}<ArrowRight size={18} aria-hidden="true"/></button>;

  return <div className="landing">
    <a className="skip-link" href="#main">Skip to content</a>
    <header className="landing-header"><Brand/>
      <nav aria-label="Main"><a href="#try">Try it</a><a href="#features">Features</a><a href="#product-tour">Tour</a><a href="#private">Privacy</a></nav>
      <button className="button secondary" onClick={onStart}>{demo ? "Try demo" : "Sign in"}</button></header>
    <main id="main">
      <section className="landing-hero" aria-labelledby="welcome-title">
        <div className="landing-hero-copy">
          <h1 id="welcome-title">See where your money goes.</h1>
          <div>
            <p className="landing-lead">A free personal finance tracker for spending, income, reimbursements and investments. Keep personal and business records apart, then see the whole picture.</p>
            <div className="button-line">{start}<a className="button quiet large" href="#try">Ask it something</a></div>
          </div>
        </div>
        <div className="landing-stage">
          <picture className="landing-window">
            <source media="(prefers-color-scheme: dark)" srcSet={shot("overview", "dark")} sizes="(max-width: 1240px) 90vw, 1060px"/>
            <img src="/landing/overview-light-1680.webp" srcSet={shot("overview", "light")} sizes="(max-width: 1240px) 90vw, 1060px" width={1680} height={1050} fetchPriority="high" alt="The Overview screen with a cash balance, monthly cash movement and a spending breakdown"/>
          </picture>
          <picture className="landing-phone">
            <source media="(prefers-color-scheme: dark)" srcSet="/landing/phone-dark.webp"/>
            <img src="/landing/phone-light.webp" width={620} height={1272} alt="The same Overview on a phone"/>
          </picture>
        </div>
        <p className="landing-caption">Real screens from the app, with fictional records.</p>
      </section>

      <section className="landing-try" id="try" aria-labelledby="try-title">
        <div className="landing-copy">
          <h2 id="try-title">Ask it something.</h2>
          <p>This is the app’s own assistant, answering from sample records right here in your browser. Ask in English or Indonesian, or describe something you bought.</p>
          <p>In the app, harder questions and bank statements go to the AI. You review every entry before it’s saved.</p>
          {!demo && <Link className="landing-link" href="/ai-demo">See the AI read a statement<ArrowRight size={16} aria-hidden="true"/></Link>}
        </div>
        <WelcomeTry onStart={onStart} demo={demo}/>
      </section>

      <section className="landing-features" id="features" aria-labelledby="features-title">
        <h2 id="features-title">For shared dinners, side projects and everything between.</h2>
        <div className="bento">
          <article className="tile tile-wide" data-tone="blue"><div><h3>Light, dark, or whatever your device uses</h3><p>Drag the handle to compare.</p></div><CompareAppearance/></article>
          <article className="tile" data-tone="peach"><div><h3>Get paid back</h3><p>Split a bill by person, record part payments and see who still owes you.</p></div>
            <div className="claims-stack" role="img" aria-label="Example: Team lunch, Rp 100.000 received of Rp 280.000. Museum tickets, Rp 135.000 not paid yet.">
              <div className="mini claims"><div><strong>Team lunch</strong><span className="pill amber">Partial</span></div><b>Rp 180.000</b><small>still owed to you</small><i><i/></i><p><span>Rp 100.000 received</span><span>Rp 280.000 claimed</span></p></div>
              <div className="mini claims"><div><strong>Museum tickets</strong><span className="pill rose">Pending</span></div><b>Rp 135.000</b><small>still owed to you</small></div>
            </div></article>
          <article className="tile" data-tone="orchid"><div><h3>Read a bank statement</h3><p>Attach a PDF. The AI drafts the entries, and the app checks them against the statement’s totals.</p></div>
            <ul className="mini checks" aria-label="Example statement checks"><li><FileText size={17} aria-hidden="true"/>statement.pdf</li>{["3 of 3 rows found", "Total debits match", "Total credits match", "Closing balance matches"].map(row => <li key={row}><Check size={16} aria-hidden="true"/>{row}</li>)}</ul></article>
          <article className="tile" data-tone="mint"><div><h3>{Object.keys(currencies).length} currencies, never mixed</h3><p>Each currency keeps its own totals, so nothing is converted behind your back.</p></div>
            <ul className="currency-cloud" aria-label="Supported currencies">{Object.entries(currencies).map(([code, name]) => <li key={code} title={name}>{code}</li>)}</ul></article>
          <article className="tile" data-tone="rose"><div><h3>A sheet for each part of life</h3><p>Personal, business or one project. Open them one at a time, or all together.</p></div>
            <ul className="mini sheets" aria-label="Example sheets">{["Personal", "Studio", "Bali trip"].map(name => <li key={name}>{name}</li>)}</ul></article>
          <article className="tile tile-wide tile-row" data-tone="blue"><div><h3>Paste from Excel or Google Sheets</h3><p>Copy your rows, paste them in, and fix anything highlighted before you save. Take it back out as a PDF statement whenever you like.</p></div>
            <div className="mini grid-sample"><table><thead><tr><th>Date</th><th>Description</th><th>Amount</th></tr></thead><tbody><tr><td>02/12/2026</td><td>Apartment rent</td><td>2.150.000</td></tr><tr><td>03/12/2026</td><td>Grocery run</td><td>364.500</td></tr><tr><td>07/12/2026</td><td>Train pass</td><td>210.000</td></tr></tbody></table></div></article>
        </div>
      </section>

      <section id="product-tour" className="landing-tour" aria-labelledby="product-tour-title">
        <div className="landing-copy"><h2 id="product-tour-title">Take the <span className="nowrap">80-second</span> tour.</h2><p>Finance Studio on desktop and phone, start to finish.</p></div>
        <video controls playsInline preload="none" poster="/product-tour/poster.jpg" aria-labelledby="product-tour-title" width={1920} height={1080}>
          <source src="/product-tour/finance-studio.mp4" type="video/mp4"/>
          <track kind="captions" src="/product-tour/captions.en.vtt" srcLang="en" label="English"/>
          <a href="/product-tour/finance-studio.mp4">Open the product tour video</a>
        </video>
      </section>

      <section className="landing-private" id="private" aria-labelledby="private-title">
        <div className="landing-copy"><h2 id="private-title">Your bank stays out of it.</h2><Link className="landing-link" href="/privacy">Read the privacy policy<ArrowRight size={16} aria-hidden="true"/></Link></div>
        <dl>
          <div><dt>No bank login</dt><dd>You add records yourself or import a statement. Finance Studio never asks for your bank password.</dd></div>
          <div><dt>Only your account</dt><dd>Your records open only for your verified email.</dd></div>
          <div><dt>AI when you ask</dt><dd>Common questions are answered on your device. The AI sees your records only when you message it.</dd></div>
        </dl>
      </section>

      <section className="landing-close" aria-labelledby="close-title"><h2 id="close-title">Start with one entry.</h2><p>What did you last spend money on?</p>{start}
        <picture><source media="(prefers-color-scheme: dark)" srcSet="/landing/phone-dark.webp"/><img src="/landing/phone-light.webp" width={620} height={1272} loading="lazy" alt=""/></picture></section>
    </main>
    <footer className="welcome-footer">
      <span>Finance Studio @whiteeorangee</span>
      <nav className="welcome-footer-links" aria-label="Footer"><a href="/privacy">Privacy Policy</a><a href="mailto:whiteeorangee@gmail.com">Contact support</a></nav>
    </footer>
  </div>;
}
