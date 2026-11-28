<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/a2a2e1bf-870f-4132-8b39-c38d9d14955b

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## Google Cloud Text-to-Speech

The voice synthesis endpoint uses Google Cloud Application Default Credentials. Enable the Cloud Text-to-Speech API and configure credentials for the server process, for example by setting `GOOGLE_APPLICATION_CREDENTIALS` to the path of a service-account JSON file. Do not commit the credential file. If credentials or the cloud service are unavailable, Voice Assessment falls back to browser speech.
