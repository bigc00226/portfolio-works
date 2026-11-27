plugins {
    alias(libs.plugins.kotlinMultiplatform)
    alias(libs.plugins.kotlinSerialization)
    alias(libs.plugins.composeCompiler)
    alias(libs.plugins.composeMultiplatform)
}

kotlin {
    jvm("desktop")

    sourceSets {
        commonMain.dependencies {
            implementation(project(":shared"))
            implementation(compose.runtime)
            implementation(compose.foundation)
            implementation(compose.material3)
            implementation(compose.ui)
            implementation(libs.ktor.client.core)
            implementation(libs.ktor.client.content.negotiation)
            implementation(libs.ktor.serialization.kotlinx.json)
        }
        val desktopMain by getting {
            dependencies {
                implementation(compose.desktop.currentOs)
                implementation(libs.ktor.client.cio)
            }
        }
        val desktopTest by getting {
            dependencies {
                implementation(kotlin("test"))
                implementation(compose.desktop.uiTestJUnit4)
                implementation(compose.desktop.currentOs)
            }
        }
    }
}

compose.desktop {
    application {
        mainClass = "com.example.anpi.app.MainKt"
    }
}

// 画面の確認（ScreenTour）：起動中のサーバーにつないで、画面を 1 枚ずつ PNG に書き出す（-Panpi.screens=<フォルダー> -Panpi.phase=answer|change）
tasks.withType<Test>().configureEach {
    maxHeapSize = "512m"
    project.findProperty("anpi.screens")?.let { systemProperty("anpi.screens", it) }
    project.findProperty("anpi.server")?.let { systemProperty("anpi.server", it) }
    project.findProperty("anpi.phase")?.let { systemProperty("anpi.phase", it) }
}
