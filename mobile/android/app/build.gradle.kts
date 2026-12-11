plugins {
    id("com.android.application")
    id("kotlin-android")
    // The Flutter Gradle Plugin must be applied after the Android and Kotlin Gradle plugins.
    id("dev.flutter.flutter-gradle-plugin")
}

android {
    namespace = "com.huit.group03.floodmonitor"
    compileSdk = flutter.compileSdkVersion
    ndkVersion = flutter.ndkVersion

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = JavaVersion.VERSION_17.toString()
    }

    defaultConfig {
        // TODO: Specify your own unique Application ID (https://developer.android.com/studio/build/application-id.html).
        applicationId = "com.huit.group03.floodmonitor"
        // You can update the following values to match your application needs.
        // For more information, see: https://flutter.dev/to/review-gradle-config.
        minSdk = flutter.minSdkVersion
        targetSdk = flutter.targetSdkVersion
        versionCode = flutter.versionCode
        versionName = flutter.versionName
    }

    val releaseKey = providers.environmentVariable("IOT_ANDROID_KEYSTORE")
    signingConfigs {
        if (releaseKey.isPresent) {
            create("iotRelease") {
                storeFile = file(releaseKey.get())
                storePassword = providers.environmentVariable("IOT_ANDROID_KEY_PASSWORD").get()
                keyAlias = "iot-final11"
                keyPassword = storePassword
            }
        }
    }
    buildTypes {
        debug {
            if (providers.environmentVariable("IOT_ANDROID_LOCAL").orNull == "true") {
                applicationIdSuffix = ".local"
            }
        }
        release {
            if (releaseKey.isPresent) signingConfig = signingConfigs.getByName("iotRelease")
        }
    }
}

flutter {
    source = "../.."
}
