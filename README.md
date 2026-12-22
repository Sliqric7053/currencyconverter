# Currency converter

App can be viewed here: https://sliqric7053.github.io/currencyconverter/

A simple currency converter with offline capabilities.

Introduction: Freecurrencyconverterapi is an API that converts one currency to another and returns result in json format. 

You are required to implement a front-end application that takes advantage of the functionalities Freecurrencyconverterapi provides. 

The application should be able convert one currency to another while offline or online. 

Requirements: 

- All Javascript MUST be written in >= ES6 
- Use Github repository for version control. 
- Host a working version of the application on Github-Pages. 
- The application must make use of the  following Service Worker Cache API IndexedDB 
- You are not to use any service worker library

## Rate Desk preview

This redesign targets the live `gh-pages` branch, not the separate historical `master` source. Serve locally with `python3 -m http.server 8000` and open <http://localhost:8000>. The six original USD pairs use Frankfurter's dated reference rates. Once installed, the service worker caches the UI and IndexedDB keeps known rates for explicit, dated offline conversion. Rates are not executable quotes.

The optional English assistant uses only the browser's built-in Prompt API. Its output is a checked field preview, never a quote or a math result. Apply is explicit, and the conversion runs only when requested. A supported browser can offer an explicitly initiated model download; there is no remote inference, telemetry, automatic setup, or synthetic fallback. Unsupported browsers retain the manual form.

Run the adapter checks with `node --test local-ai.test.js`. They use test doubles, not an actual native model.

Local AI readiness is checked only after you select **Check local AI**. Chrome may prepare or download a model during this check; creating a session and generating a suggestion require a separate button press.
