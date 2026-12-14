# Stations Maroc: App Store submission checklist

## Must do before submitting

- [ ] **Decide which Apple account publishes the app.** `app.json` points to the original developer's accounts: `owner: tahraouiachraf1`, `appleTeamId: PUK32TWT2W` and EAS `projectId 85f0b6d0…`. To publish on a different Apple developer account:
  - change `owner` and `ios.appleTeamId`
  - remove `extra.eas.projectId`
  - run `eas init`
  - if the bundle ID `com.stationsmaroc.app` is already registered to another team, pick a new one
- [ ] **Publish the privacy policy.** Put [PRIVACY_POLICY.md](PRIVACY_POLICY.md) online at `https://stationsmaroc.com/politique-de-confidentialite`. That URL currently returns 404, and the app links to it from Login and Settings. Enter the same URL in App Store Connect under App Privacy.
- [ ] **Create a demo account for Apple review** with the `all` permission and some sample data. Make sure it doesn't expire during the review, which can take several days.
- [ ] **Confirm that `POST /api/v2/logout` exists on the Laravel backend** and revokes the Sanctum token. The app now calls it on logout. It fails silently if the route is missing, but then the token stays valid on the server.
- [ ] **Fill in the App Privacy questionnaire:**
  - Data collected: Contact info (name, email, phone), User content (photos, other user content). Linked to the user. Not used for tracking.
  - No analytics, ads or location.

## App Review notes (paste into App Store Connect)

> Stations Maroc is a business management tool for gas-station operators in Morocco (purchases, sales, stock, expenses, transfers, customer credit). Accounts are created by the station's administrator from the back office. There is no public sign-up.
>
> Demo account (full access):
> Email: [demo email]
> Password: [demo password]
>
> Camera and photo library are used only to attach receipts, TPE tickets, transfer proofs and product photos to records.
>
> Account deletion: accounts are created and managed by the business administrator. Users can request deletion through the contact address in the privacy policy, available from Settings → Politique de confidentialité.

## Risks to know about

- **Guideline 3.2 (business apps).** Apple may reply that an app made for one organisation's staff belongs in Unlisted distribution or Apple Business Manager. If that happens, request Unlisted App distribution. It is the quickest route and needs no code changes.
- **Guideline 5.1.1(v) (account deletion).** Admins create accounts inside the app. If Apple insists on self-service deletion, add a "Supprimer mon compte" action backed by an API endpoint.

## Build and submit

```bash
npm ci
npx expo-doctor
eas build -p ios --profile production
eas submit -p ios --latest
```

## Screenshots

App Store Connect needs at least one set of iPhone 6.9" screenshots (1320×2868 or 1290×2796). Take them in the simulator using the demo account.
