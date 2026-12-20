# Getting Falling Eggs onto the App Store and Google Play

The web version and the apps are built from the same code in this repo.

- **Web:** pushing to `main` deploys to GitHub Pages, the same as before.
- **Apps:** the **iOS app** and **Android app** workflows build on GitHub's own machines, Macs included, so you never need Xcode or Android Studio. Run them from the **Actions** tab (pick the workflow, then **Run workflow**), or push a version tag such as `v0.8.0`.

The parts below are one-time setup that only you can do, because they're tied to your identity and payment details. Secrets go into GitHub, not into chat.

---

## 1. Developer accounts

| Store | Cost | Where |
|---|---|---|
| Apple Developer Program | $99 / year | https://developer.apple.com/programs/enroll/ |
| Google Play Console | $25 once | https://play.google.com/console/signup |

Both stores verify your identity, which can take a few days. If you sign up as a company rather than an individual, Apple also needs a free D-U-N-S number.

---

## 2. Apple (iPhone / iPad)

### 2a. Create the app record
1. Go to **App Store Connect → Apps → + → New App**.
2. Fill in the fields:
   - **Platform:** iOS
   - **Name:** Falling Eggs. You can pick another name if it's taken.
   - **Bundle ID:** `com.weirdarcadegames.fallingeggs`. If it isn't in the list, register it first under *Certificates, Identifiers & Profiles → Identifiers → +*.
   - **SKU:** anything, for example `fallingeggs`.

### 2b. Create an API key, so GitHub can sign and upload for you
1. Go to **App Store Connect → Users and Access → Integrations → App Store Connect API → Team Keys → +**.
2. Name it `GitHub builds` and set **Access** to **Admin**. Admin is needed so GitHub can create the signing certificates itself.
3. Download the `.p8` file. **Apple only lets you download it once**, so keep a copy somewhere safe.
4. Note the **Key ID** (shown next to the key) and the **Issuer ID** (shown at the top of the page).
5. Find your **Team ID** at https://developer.apple.com/account under *Membership details*.

### 2c. Add the Apple secrets to GitHub
Go to the repo's **Settings → Secrets and variables → Actions → New repository secret**, and add:

| Secret name | Value |
|---|---|
| `APPSTORE_API_KEY_ID` | the Key ID |
| `APPSTORE_API_ISSUER_ID` | the Issuer ID |
| `APPLE_TEAM_ID` | the Team ID |
| `APPSTORE_API_KEY_P8` | the `.p8` file, base64-encoded. On a Mac: `base64 -i AuthKey_XXXXXX.p8 \| pbcopy`, then paste. |

After that, each **iOS app** run uploads a build to **TestFlight**. Install the TestFlight app on your iPhone to play it. Until the secrets exist, the workflow only checks that the app compiles.

---

## 3. Google (Android)

### 3a. Make an upload key (once, on your Mac)
This needs Java. If `keytool` isn't found, install Java from https://adoptium.net first.

```
keytool -genkeypair -v -keystore upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
```

It asks for a password and a few name fields. Back up `upload.jks` and the password. Google can reset a lost upload key, but it takes a while.

### 3b. Add the Android secrets to GitHub

| Secret name | Value |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | `base64 -i upload.jks \| pbcopy`, then paste |
| `ANDROID_KEYSTORE_PASSWORD` | the keystore password |
| `ANDROID_KEY_ALIAS` | `upload` |
| `ANDROID_KEY_PASSWORD` | the key password (often the same as the keystore password) |

### 3c. Create the app and do the first upload by hand
1. In **Play Console → Create app**, name it Falling Eggs and make it a free game.
2. Run the **Android app** workflow. Download the `…-release-aab` file from the finished run, and upload it once by hand to **Testing → Internal testing**. Google requires the first upload to come through the website.

### 3d. Optional: automatic uploads after that
1. In Google Cloud, create a **service account** and download its JSON key.
2. In **Play Console → Users and permissions**, invite the service account's email with permission to release to testing tracks.
3. Add a GitHub secret named `PLAY_SERVICE_ACCOUNT_JSON` and paste the whole JSON file into it.

After that, each run uploads a draft to internal testing.

### 3e. Closed test (personal accounts)
Before a public launch, Google needs **at least 12 testers opted in for 14 days in a row** on a closed test track. Friends and family count.

### Testing on Android right now
Every **Android app** run also produces a `…-debug-apk` file you can install straight onto an Android phone, with no accounts needed. Download it on the phone, open it, and allow installing from that source.

---

## 4. Before submitting to review

- **Privacy policy URL.** Both stores require one, even though the game collects nothing. A short page on the GitHub Pages site will do.
- **Privacy questions.** Apple's App Privacy and Google's Data safety: *no data collected*.
- **Age rating questionnaire.** It should come out 4+ / Everyone.
- **Store listing.** Description, icon (already made), screenshots and an optional trailer.
- **Full version unlock.** This will be an in-app purchase, added later. Apple also requires a "Restore purchases" button.

## How versions work
- The app's version number comes from `version` in `package.json` (currently shown on the title screen).
- The build number is the workflow's run number, so every run is unique.
- To release: bump the version, then push a tag such as `v0.8.0`. Both app workflows run automatically.
