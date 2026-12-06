import java.util.Properties

plugins { id("com.android.application") }

// -PeonTest=true : telefondaki Eon Finans'a dokunmayan, yanına kurulan test uygulaması (com.eon.finans.test).
val eonTest = (project.findProperty("eonTest") as String?) == "true"
val releaseKeystore: String? = System.getenv("EON_KEYSTORE_FILE")
// Eon Finans'ın kendi sabit imzası (23.10.4 ile başladı). Bu dosya ve şifresi kaybolursa güncellemeler üzerine kurulamaz; yedekle.
val ownProps = Properties().apply {
    val f = file("eon-finans-release.properties"); if (f.isFile) f.inputStream().use { stream -> this.load(stream) }
}

android {
    namespace = "com.eon.finans"
    compileSdk = 34
    defaultConfig {
        applicationId = "com.eon.finans"
        minSdk = 26
        targetSdk = 34
        versionCode = 231006
        versionName = "23.10.5"
        manifestPlaceholders["appLabel"] = "Eon Finans"
    }
    signingConfigs {
        // Sabit test imzası: test sürümleri birbirinin üzerine güncellenebilir. Dağıtım imzası değildir.
        create("eonTest") {
            storeFile = file("eon-test.keystore")
            storePassword = "eontest"
            keyAlias = "eontest"
            keyPassword = "eontest"
        }
        if (ownProps.getProperty("storePassword") != null) create("eonOwn") {
            storeFile = file("eon-finans-release.keystore")
            storePassword = ownProps.getProperty("storePassword")
            keyAlias = ownProps.getProperty("keyAlias")
            keyPassword = ownProps.getProperty("keyPassword")
        }
        if (releaseKeystore != null) create("eonRelease") {
            storeFile = file(releaseKeystore)
            storePassword = System.getenv("EON_KEYSTORE_PASSWORD")
            keyAlias = System.getenv("EON_KEY_ALIAS")
            keyPassword = System.getenv("EON_KEY_PASSWORD")
        }
    }
    buildTypes {
        getByName("debug") {
            signingConfig = signingConfigs.getByName("eonTest")
            if (eonTest) {
                applicationIdSuffix = ".test"
                versionNameSuffix = "-test"
                manifestPlaceholders["appLabel"] = "Eon Finans Test"
            }
        }
        getByName("release") {
            isMinifyEnabled = false
            signingConfig = when {
                releaseKeystore != null -> signingConfigs.getByName("eonRelease")
                ownProps.getProperty("storePassword") != null -> signingConfigs.getByName("eonOwn")
                else -> null
            }
        }
    }
    lint {
        checkReleaseBuilds = false
        abortOnError = false
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}
dependencies {
    implementation("androidx.webkit:webkit:1.11.0")
    implementation("com.alphacephei:vosk-android:0.3.47@aar")
    implementation("net.java.dev.jna:jna:5.13.0@aar")
    implementation("androidx.core:core:1.13.1")
    implementation("androidx.profileinstaller:profileinstaller:1.3.1")
    implementation("androidx.annotation:annotation:1.6.0")
}
