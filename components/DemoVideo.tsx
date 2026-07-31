"use client";

import { useState } from "react";

/*
 * Demo video slot.
 *
 * Configured entirely by NEXT_PUBLIC_DEMO_VIDEO_URL. Until that's set,
 * this renders nothing at all — an empty "demo coming soon" frame on a
 * landing page reads as an unfinished product, which is worse than not
 * mentioning a demo.
 *
 * Click-to-play with a poster image rather than an embedded iframe on
 * load: a YouTube/Loom iframe pulls several hundred KB and third-party
 * cookies on every visit, for something most visitors never press. The
 * iframe is only mounted after a click.
 *
 * Supports either a direct MP4 (served from /public or any CDN) or an
 * embeddable URL. Anything ending in .mp4 or .webm plays natively; the
 * rest is treated as an embed.
 */

const VIDEO_URL = process.env.NEXT_PUBLIC_DEMO_VIDEO_URL ?? "";
const POSTER_URL = process.env.NEXT_PUBLIC_DEMO_VIDEO_POSTER ?? "/og.png";

export default function DemoVideo() {
  const [playing, setPlaying] = useState(false);

  if (!VIDEO_URL) return null;

  const isFile = /\.(mp4|webm)(\?|$)/i.test(VIDEO_URL);

  return (
    <section className="section" id="demo">
      <div className="container" style={{ textAlign: "center" }}>
        <div className="eyebrow" style={{ justifyContent: "center", display: "flex" }}>
          See it work
        </div>
        <h2 className="h2" style={{ marginBottom: "0.75rem" }}>
          Two minutes, start to finish.
        </h2>
        <p className="sub" style={{ marginBottom: "2.5rem" }}>
          A real run — supplier in, priced and checked listings out, CSV downloaded.
        </p>

        <div className="demo-frame">
          {playing ? (
            isFile ? (
              // eslint-disable-next-line jsx-a11y/media-has-caption
              <video src={VIDEO_URL} controls autoPlay playsInline className="demo-media" />
            ) : (
              <iframe
                src={VIDEO_URL}
                title="ListJet product demo"
                className="demo-media"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; picture-in-picture"
                allowFullScreen
              />
            )
          ) : (
            <button
              type="button"
              className="demo-poster"
              onClick={() => setPlaying(true)}
              aria-label="Play the ListJet product demo"
              style={{ backgroundImage: `url(${POSTER_URL})` }}
            >
              <span className="demo-play" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M8 5v14l11-7z" />
                </svg>
              </span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
