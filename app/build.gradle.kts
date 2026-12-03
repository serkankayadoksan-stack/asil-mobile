plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.eon.asil"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.eon.asil"
        minSdk = 26
        targetSdk = 34
        versionCode = (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt()
        versionName = "0.5." + (System.getenv("GITHUB_RUN_NUMBER") ?: "0")   // Releases sayfasındaki sürümle aynı
        // Eon Finans adresi: depodaki eon-url.txt dosyasından okunur
        val eonUrl = rootProject.file("eon-url.txt").takeIf { it.exists() }?.readText()?.trim()?.trimEnd('/') ?: ""
        buildConfigField("String", "EON_URL", "\"$eonUrl\"")
    }

    buildFeatures { buildConfig = true }

    // Sabit imza: her yeni APK eskisinin üstüne güncelleme olarak kurulur.
    signingConfigs {
        create("eon") {
            storeFile = file("eon-asil.jks")
            storePassword = System.getenv("EON_KEYSTORE_PASS") ?: "eonasil2026"
            keyAlias = "eonasil"
            keyPassword = System.getenv("EON_KEYSTORE_PASS") ?: "eonasil2026"
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("eon")
        }
        debug {
            signingConfig = signingConfigs.getByName("eon")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }

    androidResources {
        // Vosk modeli sıkıştırılmadan paketlensin
        noCompress += listOf("mdl", "fst", "conf", "int", "txt", "mat")
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.webkit:webkit:1.11.0")
    // Cihaz üzerinde, ücretsiz (Apache 2.0) "Hey Aşil" uyandırma kelimesi
    implementation("com.alphacephei:vosk-android:0.3.47@aar")
    implementation("net.java.dev.jna:jna:5.13.0@aar")
    // Aşama 8.1: PDF metin katmanını telefonda okumak için (ücretsiz, Apache 2.0)
    implementation("com.tom-roush:pdfbox-android:2.0.27.0")
    // Aşama 8.2: fotoğraf / taranmış belge yazısı — model APK içinde, internetsiz ve ücretsiz
    implementation("com.google.mlkit:text-recognition:16.0.1")
    // Aşama 9.2: pil dostu konum bölgeleri (geofence) — ücretsiz
    implementation("com.google.android.gms:play-services-location:21.3.0")
}
