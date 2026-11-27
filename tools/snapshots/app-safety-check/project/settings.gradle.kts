rootProject.name = "anpi"

pluginManagement {
    repositories {
        gradlePluginPortal()
        mavenCentral()
        google()
    }
}

dependencyResolutionManagement {
    repositories {
        mavenCentral()
        google()
    }
}

include(":shared")       // 共通のロジック（Kotlin Multiplatform：震度・対象の判定・集計・再通知）
include(":server")       // Ktor のサーバー（気象庁の電文の受信・回答・管理画面の WebSocket）
include(":composeApp")   // 社員のアプリ（Compose Multiplatform）
