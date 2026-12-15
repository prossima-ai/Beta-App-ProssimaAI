import Document, { Head, Html, Main, NextScript } from "next/document";
import Script from "next/script";

const { NODE_ENV, REACT_SCAN } = process.env;

class MyDocument extends Document {
  render() {
    return (
      <Html>
        <Head>
          {NODE_ENV === "development" && REACT_SCAN === "true" && (
            // eslint-disable-next-line @next/next/no-sync-scripts
            <script src="https://unpkg.com/react-scan/dist/auto.global.js" />
          )}
          {process.env.NEXT_PUBLIC_ENABLE_BOT_CRAWLING !== "true" && (
            <meta name="robots" content="noindex" />
          )}
        </Head>
        <body>
          <noscript>
            <iframe
              src={`https://www.googletagmanager.com/ns.html?id=${process.env.NEXT_PUBLIC_GTM_TRACKING_ID}`}
              height="0"
              width="0"
              style={{ display: "none", visibility: "hidden" }}
            ></iframe>
          </noscript>
          <Main />
          <NextScript />
          {/* Privacy mask initialization script */}
          <Script id="privacy-mask-init" strategy="beforeInteractive">
            {`
              (function() {
                // Initialize privacy mask state from localStorage on page load.
                function initPrivacyMask() {
                  const stored = localStorage.getItem('privacy-mask');
                  const isEnabled = stored === 'true';

                  if (isEnabled) {
                    document.body.classList.add('privacy-mask-enabled');
                  }
                }

                // Run on DOM ready.
                if (document.readyState === 'loading') {
                  document.addEventListener('DOMContentLoaded', initPrivacyMask);
                } else {
                  initPrivacyMask();
                }
              })();
            `}
          </Script>
        </body>
      </Html>
    );
  }
}

export default MyDocument;
