"use client";

import Link from "next/link";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { ArrowRight, Check, FileText } from "lucide-react";
import { Brand } from "@/components/Brand";
import { spending } from "@/components/scene/spending";
import { currencies, money } from "@/lib/ledger";
import { CompareAppearance } from "./CompareAppearance";
import { Lit, shot } from "./Lit";
import { useLandingMotion } from "./motion";
import { WelcomeTry } from "./WelcomeTry";

const steps = [
  {
    title: "Write it down",
    text: "Type “lunch 45k”, fill in the form, or paste a page of rows. It takes a few seconds.",
  },
  {
    title: "Watch it pile up",
    text: "Every entry lands in a category. Here, each coin is Rp 50.000 of one month’s spending.",
  },
  {
    title: "See the whole month",
    text: "Balances, spending and what people owe you, together on one screen.",
  },
];

export function WelcomePage({ demo, onStart }: { demo: boolean; onStart: () => void }) {
  const root = useRef<HTMLDivElement>(null),
    canvas = useRef<HTMLCanvasElement>(null);

  const [live, setLive] = useState(false);
  const [step, setStep] = useState(0);
  useLandingMotion(root, setStep);

  useEffect(() => {
    if (window.location.hash === "#product-tour") {
      document.getElementById("product-tour")?.scrollIntoView();
    }

    let stop: (() => void) | undefined,
      left = false;

    // The page is readable first; the 3D library loads after it.
    const load = async () => {
      try {
        const [{ startScene }] = await Promise.all([
          import("./scene"),
          document.fonts.load('700 100px "Finance Studio"'),
        ]);

        if (left || !root.current || !canvas.current) {
          return;
        }
        stop = startScene({
          root: root.current,
          canvas: canvas.current,
          still: matchMedia("(prefers-reduced-motion: reduce)").matches,
          onReady: () => setLive(true),
        });
      } catch {
        /* Without WebGL, the page keeps its still pictures. */
      }
    };

    const timer = setTimeout(() => void load(), 60);
    return () => {
      left = true;
      clearTimeout(timer);
      stop?.();
    };
  }, []);

  const start = (
    <button className="button primary large" onClick={onStart}>
      <span>{demo ? "Try the demo" : "Get started free"}</span>
      <ArrowRight size={18} aria-hidden="true" />
    </button>
  );

  return (
    <div className="landing" ref={root} data-live={live || undefined}>
      <div className="landing-sky" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
      <canvas className="landing-scene" ref={canvas} aria-hidden="true" />
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="landing-header">
        <Brand />
        <nav aria-label="Main">
          <a href="#how">How it works</a>
          <a href="#try">Try it</a>
          <a href="#features">Features</a>
          <a href="#product-tour">Tour</a>
          <a href="#private">Privacy</a>
          <span className="nav-coin" aria-hidden="true">
            <i>Rp</i>
          </span>
        </nav>
        <button className="button secondary" onClick={onStart}>
          {demo ? "Try demo" : "Sign in"}
        </button>
      </header>
      <main id="main">
        <section className="landing-hero" aria-labelledby="welcome-title">
          <div className="landing-hero-copy">
            <h1 id="welcome-title">
              <span>See where</span> <span>your money</span> <span>goes.</span>
            </h1>
            <p className="landing-lead">
              A free personal finance tracker for spending, income, reimbursements and investments.
              Keep personal and business records apart, then see the whole picture.
            </p>
            <div className="button-line">
              {start}
              <a className="button secondary large" href="#try">
                <span>Ask it something</span>
              </a>
            </div>
          </div>
          <div className="landing-object" data-scene="hero">
            <img src="/favicon.svg" alt="" width={300} height={300} />
            <button
              type="button"
              className="logo-hit"
              onClick={() => root.current?.dispatchEvent(new Event("scatter-coins"))}
              aria-label="Scatter the coins"
              tabIndex={live ? 0 : -1}
            />
            <p aria-hidden="true">Move through the coins, or click the logo.</p>
          </div>
        </section>

        <section className="landing-stage" aria-label="The app on desktop and phone">
          <div className="landing-window-wrap" data-tilt="7">
            <picture className="landing-window">
              <source
                media="(prefers-color-scheme: dark)"
                srcSet={shot("overview", "dark")}
                sizes="(max-width: 1240px) 90vw, 1180px"
              />
              <img
                src="/landing/overview-light-1680.webp"
                srcSet={shot("overview", "light")}
                sizes="(max-width: 1240px) 90vw, 1180px"
                width={1680}
                height={1050}
                alt="The Overview screen with a cash balance, monthly cash movement and a spending breakdown"
              />
            </picture>
            <picture className="landing-phone">
              <source media="(prefers-color-scheme: dark)" srcSet="/landing/phone-dark.webp" />
              <img
                src="/landing/phone-light.webp"
                width={620}
                height={1272}
                alt="The same Overview on a phone"
              />
            </picture>
          </div>
          <p className="landing-caption">Real screens from the app, with fictional records.</p>
        </section>

        <section className="landing-story" id="how" data-scene="story" aria-labelledby="how-title">
          <div className="story-pin">
            <div className="story-copy">
              <h2 id="how-title">Every coin finds its place.</h2>
              <ol>
                {steps.map((item, index) => (
                  <li key={item.title} data-active={index === step || undefined}>
                    <h3>{item.title}</h3>
                    <p>{item.text}</p>
                    <i aria-hidden="true" />
                  </li>
                ))}
              </ol>
            </div>
            <div className="story-stage" data-scene="stage">
              <ul aria-label="Example spending for one month">
                {spending.map((row, index) => (
                  <li
                    key={row.name}
                    data-column={index}
                    style={
                      { "--coin": row.color, "--share": row.minor / 215_000_000 } as CSSProperties
                    }
                  >
                    <span>{row.name}</span>
                    <strong data-amount>{money(row.minor, "IDR")}</strong>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section className="landing-try" id="try" aria-labelledby="try-title">
          <div className="landing-copy">
            <h2 id="try-title">
              <Lit>Ask it something.</Lit>
            </h2>
            <p>
              This is the app’s own assistant, answering from sample records right here in your
              browser. Ask in English or Indonesian, or describe something you bought.
            </p>
            <p>
              In the app, harder questions and bank statements go to the AI. You review every entry
              before it’s saved.
            </p>
            {!demo && (
              <Link className="landing-link" href="/ai-demo">
                See the AI read a statement
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            )}
          </div>
          <WelcomeTry onStart={onStart} demo={demo} />
        </section>

        <section className="landing-features" id="features" aria-labelledby="features-title">
          <h2 id="features-title">
            <Lit>For shared dinners, side projects and everything between.</Lit>
          </h2>
          <div className="bento">
            <article data-tilt="9" className="tile tile-wide" data-tone="blue">
              <div>
                <h3>Light, dark, or whatever your device uses</h3>
                <p>Drag the handle to compare.</p>
              </div>
              <CompareAppearance />
            </article>
            <article data-tilt="9" className="tile" data-tone="peach">
              <div>
                <h3>Get paid back</h3>
                <p>Split a bill by person, record part payments and see who still owes you.</p>
              </div>
              <div
                className="claims-stack"
                role="img"
                aria-label="Example: Team lunch, Rp 100.000 received of Rp 280.000. Museum tickets, Rp 135.000 not paid yet."
              >
                <div className="mini claims">
                  <div>
                    <strong>Team lunch</strong>
                    <span className="swap">
                      <span className="pill amber">Partial</span>
                      <span className="pill green">Settled</span>
                    </span>
                  </div>
                  <b className="swap">
                    <span>Rp 180.000</span>
                    <span>Rp 0</span>
                  </b>
                  <small>still owed to you</small>
                  <i>
                    <i />
                  </i>
                  <p>
                    <span>Rp 100.000 received</span>
                    <span>Rp 280.000 claimed</span>
                  </p>
                </div>
                <div className="mini claims">
                  <div>
                    <strong>Museum tickets</strong>
                    <span className="pill rose">Pending</span>
                  </div>
                  <b>Rp 135.000</b>
                  <small>still owed to you</small>
                </div>
              </div>
            </article>
            <article data-tilt="9" className="tile" data-tone="orchid">
              <div>
                <h3>Read a bank statement</h3>
                <p>
                  Attach a PDF. The AI drafts the entries, and the app checks them against the
                  statement’s totals.
                </p>
              </div>
              <ul className="mini checks" aria-label="Example statement checks">
                <li>
                  <FileText size={17} aria-hidden="true" />
                  statement.pdf
                </li>
                {[
                  "3 of 3 rows found",
                  "Total debits match",
                  "Total credits match",
                  "Closing balance matches",
                ].map(row => (
                  <li key={row}>
                    <Check size={16} aria-hidden="true" />
                    {row}
                  </li>
                ))}
              </ul>
            </article>
            <article data-tilt="9" className="tile" data-tone="mint">
              <div>
                <h3>{Object.keys(currencies).length} currencies, never mixed</h3>
                <p>Each currency keeps its own totals, so nothing is converted behind your back.</p>
              </div>
              <ul className="currency-cloud" aria-label="Supported currencies">
                {Object.entries(currencies).map(([code, name]) => (
                  <li key={code} title={name}>
                    {code}
                  </li>
                ))}
              </ul>
            </article>
            <article data-tilt="9" className="tile" data-tone="rose">
              <div>
                <h3>A sheet for each part of life</h3>
                <p>Personal, business or one project. Open them one at a time, or all together.</p>
              </div>
              <ul className="mini sheets" aria-label="Example sheets">
                {["Personal", "Studio", "Bali trip"].map(name => (
                  <li key={name}>{name}</li>
                ))}
              </ul>
            </article>
            <article data-tilt="9" className="tile tile-wide tile-row" data-tone="blue">
              <div>
                <h3>Paste from Excel or Google Sheets</h3>
                <p>
                  Copy your rows, paste them in, and fix anything highlighted before you save. Take
                  it back out as a PDF statement whenever you like.
                </p>
              </div>
              <div className="mini grid-sample">
                <table>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Description</th>
                      <th>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>02/12/2026</td>
                      <td>Apartment rent</td>
                      <td>2.150.000</td>
                    </tr>
                    <tr>
                      <td>03/12/2026</td>
                      <td>Grocery run</td>
                      <td>364.500</td>
                    </tr>
                    <tr>
                      <td>07/12/2026</td>
                      <td>Train pass</td>
                      <td>210.000</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </article>
          </div>
        </section>

        <section id="product-tour" className="landing-tour" aria-labelledby="product-tour-title">
          <div className="landing-copy">
            <h2 id="product-tour-title">
              Take the <span className="nowrap">80-second</span> tour.
            </h2>
            <p>Finance Studio on desktop and phone, recorded in the real app with sample data.</p>
          </div>
          <video
            controls
            playsInline
            preload="none"
            poster="/product-tour/poster.jpg"
            aria-labelledby="product-tour-title"
            width={1920}
            height={1080}
          >
            <source src="/product-tour/finance-studio.mp4?v=6" type="video/mp4" />
            <track
              kind="captions"
              src="/product-tour/captions.en.vtt?v=6"
              srcLang="en"
              label="English"
            />
            <a href="/product-tour/finance-studio.mp4">Open the product tour video</a>
          </video>
        </section>

        <section className="landing-private" id="private" aria-labelledby="private-title">
          <div className="landing-copy">
            <h2 id="private-title">
              <Lit>Your bank stays out of it.</Lit>
            </h2>
            <Link className="landing-link" href="/privacy">
              Read the privacy policy
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
          <dl>
            <div>
              <dt>No bank login</dt>
              <dd>
                You add records yourself or import a statement. Finance Studio never asks for your
                bank password.
              </dd>
            </div>
            <div>
              <dt>Only your account</dt>
              <dd>Your records open only for your verified email.</dd>
            </div>
            <div>
              <dt>AI when you ask</dt>
              <dd>
                Common questions are answered on your device. The AI sees your records only when you
                message it.
              </dd>
            </div>
          </dl>
        </section>

        <section className="landing-close" aria-labelledby="close-title">
          <div className="close-object" data-scene="close">
            <img src="/favicon.svg" alt="" width={200} height={200} loading="lazy" />
          </div>
          <h2 id="close-title">Start with one entry.</h2>
          <p>What did you last spend money on?</p>
          {start}
        </section>
      </main>
      <footer className="welcome-footer">
        <span>Finance Studio @whiteeorangee</span>
        <nav className="welcome-footer-links" aria-label="Footer">
          <a href="/privacy">Privacy Policy</a>
          <a href="mailto:whiteeorangee@gmail.com">Contact support</a>
        </nav>
      </footer>
    </div>
  );
}
