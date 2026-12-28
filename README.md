# Feed

Feed is a React + TypeScript social app built with Vite and Firebase. It includes a public feed, profiles, stories, direct and group messaging, calls, saved posts, communities, notes, and live Spaces.

## Development

Requirements: Node.js 24.12+ and npm.

```bash
npm ci
npm run dev
```

Create a production build with:

```bash
npm run build
```

Run the static checks with:

```bash
npm run lint
```

## Firebase configuration

The app reads its client Firebase configuration from `firebase-applet-config.json`. The repository's deployment configuration currently targets the `airseeds` Firebase project and the `feedmedia` Hosting site.

Media uploads use the optional `VITE_UPLOADTHING_ENDPOINT` environment variable. The UploadThing secret must remain on the server; never place a provider secret in a `VITE_*` variable or in client code. Without an upload endpoint, the client compresses image files and stores supported image data URLs in Firestore. Video uploads require the upload endpoint.

## Firestore rules

The production rules live in `firestore.rules`; Realtime Database rules live in `database.rules.json`. The Firestore rules contain a separately maintained RIYASH PAY section for the existing Airseeds payment flow. Keep that block intact when changing Feed rules.

The current rules test suite uses the Firebase Local Emulator Suite:

```bash
npm ci
npm install --no-save --package-lock=false @firebase/rules-unit-testing@6.0.0 firebase-tools
npm run test:rules
```

The tests use the non-production `demo-feed-rules` project ID and do not connect to the live Firebase project.

## Deployment

Firebase Hosting and the Firebase security rules are deployed by GitHub Actions. The existing rules deployment workflow requires the repository secret `FIREBASE_SERVICE_ACCOUNT_AIRSEEDS`. Rules are deployed to the configured production project only after changes reach `main`; a pull request branch does not deploy them.
