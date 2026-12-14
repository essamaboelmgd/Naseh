# Naseh mobile

Flutter app for Android and iOS. Talks to the API in `../server`; it holds no business rules of its own.

```
lib/
  core/        config, theme (tokens.g.dart is generated), network, storage, routing, shared widgets
  features/    auth, lock (PIN + biometrics), home, subscription, settings
               each split into data / application / presentation
test/          unit, widget and golden tests
```

- State: Riverpod. Navigation: go_router, with one redirect function (`resolveRedirect`) that decides between splash, sign-in, setup, PIN and the app.
- The refresh token lives in the platform keystore; the access token only in memory. A 401 triggers one shared refresh.
- The app PIN is hashed with PBKDF2-HMAC-SHA256 (120k rounds, random salt) off the UI thread. Five wrong tries sign the user out.

## Run

```sh
cp .env.example .env          # set API_URL
flutter run --dart-define-from-file=.env
```

On a real phone, `API_URL` must be your computer's LAN address (for example `http://192.168.1.20:4000`), and the API must listen on that interface.

## Test

```sh
flutter analyze
flutter test --exclude-tags golden    # what CI runs
flutter test --tags golden            # pixel comparisons, run locally
flutter test --update-goldens --tags golden   # after an intended design change
```
