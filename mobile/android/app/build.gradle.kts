import java.util.Base64

plugins {
    id("com.android.application")
    // The Flutter Gradle Plugin must be applied after the Android and Kotlin Gradle plugins.
    id("dev.flutter.flutter-gradle-plugin")
}

val firebaseDefines = providers.gradleProperty("dart-defines").orNull
    ?.split(",")
    ?.mapNotNull { encoded ->
        runCatching {
            String(Base64.getDecoder().decode(encoded), Charsets.UTF_8).split("=", limit = 2)
        }.getOrNull()?.takeIf { it.size == 2 }
    }
    ?.associate { it[0] to it[1] }
    .orEmpty()
val firebaseAndroidOptions = mapOf(
    "google_app_id" to firebaseDefines["NASEH_FIREBASE_ANDROID_APP_ID"],
    "google_api_key" to firebaseDefines["NASEH_FIREBASE_ANDROID_API_KEY"],
    "gcm_defaultSenderId" to firebaseDefines["NASEH_FIREBASE_SENDER_ID"],
    "project_id" to firebaseDefines["NASEH_FIREBASE_PROJECT_ID"],
)

val signingValues = listOf(
    "NASEH_KEYSTORE_PATH",
    "NASEH_KEYSTORE_PASSWORD",
    "NASEH_KEY_ALIAS",
    "NASEH_KEY_PASSWORD",
).map { System.getenv(it)?.takeIf(String::isNotBlank) }
val hasReleaseSigning = signingValues.all { it != null }
require(hasReleaseSigning || signingValues.all { it == null }) { "Incomplete release signing settings" }
require(System.getenv("NASEH_REQUIRE_RELEASE_SIGNING") != "true" || hasReleaseSigning) {
    "Release signing settings are required"
}

android {
    namespace = "app.naseh.naseh"
    compileSdk = flutter.compileSdkVersion
    ndkVersion = flutter.ndkVersion

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    defaultConfig {
        // TODO: Specify your own unique Application ID (https://developer.android.com/studio/build/application-id.html).
        applicationId = "app.naseh.naseh"
        // You can update the following values to match your application needs.
        // For more information, see: https://flutter.dev/to/review-gradle-config.
        minSdk = maxOf(flutter.minSdkVersion, 24)
        targetSdk = flutter.targetSdkVersion
        // Uses the version code from pubspec.yaml. When using split APKs, 1000 * ABI_VERSION
        // is added automatically by Flutter. (https://developer.android.com/studio/build/configure-apk-splits#configure-APK-versions)
        // You can force using the value of versionCode by specifying the `-P force-version-code-ignoring-abi=true`
        // flag during build.
        versionCode = flutter.versionCode
        versionName = flutter.versionName
        if (firebaseAndroidOptions.values.all { !it.isNullOrBlank() }) {
            firebaseAndroidOptions.forEach { (name, value) ->
                resValue("string", name, value!!)
            }
        }
    }

    signingConfigs {
        if (hasReleaseSigning) {
            create("production") {
                storeFile = file(signingValues[0]!!)
                storePassword = signingValues[1]
                keyAlias = signingValues[2]
                keyPassword = signingValues[3]
            }
        }
    }

    buildTypes {
        release {
            signingConfig = signingConfigs.getByName(if (hasReleaseSigning) "production" else "debug")
        }
    }
}

kotlin {
    compilerOptions {
        jvmTarget = org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17
    }
}

flutter {
    source = "../.."
}

dependencies {
    implementation("androidx.core:core:1.13.1")
    implementation("cz.adaptech.tesseract4android:tesseract4android:4.9.0")
}
