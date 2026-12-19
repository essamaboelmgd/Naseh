# Native push

The settings widget requests permission only after the user enables it. The authenticated API must implement `GET /push/native`, `POST /push/native/subscribe` and `POST /push/native/unsubscribe`. The current web-push endpoints are separate.

## Integration

Place `NativePushSettings(userId: user.id)` in authenticated settings. After authentication, call `await resumeNativePush(ref, user.id)` on the app's long-lived `WidgetRef`. This restores an existing opt-in and listens for token rotation without prompting.

Before invalidating the session or calling the logout endpoint, call `await cleanupNativePushBeforeSignOut(ref, user.id)` with the session provider's `Ref`. It returns false when remote removal or local token deletion could not be confirmed. The caller can warn the user or retry before signing out. Local cleanup is attempted even when the API fails.

Notification taps expose only `/notifications`. Router wiring is left to the host. Subscribe to `service.notificationOpens` and call `service.takeNotificationRoute()` to consume the route. Also consume it after `resumeNativePush` completes to handle a cold-start tap. Navigate only once the session and app lock permit it.

## Public Firebase configuration

Pass these public client values using Flutter's `--dart-define` or `--dart-define-from-file`.

| Both platforms | Android | iOS |
|---|---|---|
| `NASEH_FIREBASE_PROJECT_ID` | `NASEH_FIREBASE_ANDROID_API_KEY` | `NASEH_FIREBASE_IOS_API_KEY` |
| `NASEH_FIREBASE_SENDER_ID` | `NASEH_FIREBASE_ANDROID_APP_ID` | `NASEH_FIREBASE_IOS_APP_ID` |
| | | `NASEH_FIREBASE_IOS_BUNDLE_ID` (defaults to `app.naseh.naseh`) |

Use the Firebase app IDs registered for the actual Android application ID and iOS bundle ID. Missing values or a disabled server leave the feature unavailable. Do not put service-account credentials or APNs private keys in the app.

Android builds expose the public options as native resources for process startup. Delivery requires a compatible Google Play services device or emulator. On iOS, enable Push Notifications for the Apple App ID and provisioning profile, upload an APNs key to Firebase, and keep Firebase method swizzling enabled. For a push-enabled build, set the Xcode build setting `NASEH_PUSH_ENTITLEMENTS` to `Runner/RunnerPush.entitlements`. It is unset by default so ordinary builds do not require push provisioning. `NASEH_APS_ENVIRONMENT` defaults to development for Debug/Profile and production for Release and must match the signing profile.

System notification display depends on the FCM payload and OS permissions. Foreground banners and custom background data processing are not configured here. Test delivery on real devices with the matching Firebase project and signing setup.

Reference [Firebase Flutter setup](https://firebase.google.com/docs/flutter/setup) and [Flutter Cloud Messaging setup](https://firebase.google.com/docs/cloud-messaging/flutter/get-started).
