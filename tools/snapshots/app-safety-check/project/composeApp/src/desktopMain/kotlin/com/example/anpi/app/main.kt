package com.example.anpi.app

import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Window
import androidx.compose.ui.window.application
import androidx.compose.ui.window.rememberWindowState

/** デスクトップで動かして確かめる（スマホの大きさのウィンドウ） */
fun main() = application {
    val server = System.getProperty("anpi.server") ?: "http://localhost:4725"
    val employee = System.getProperty("anpi.employee") ?: "E1023"
    Window(onCloseRequest = ::exitApplication, title = "安否確認", state = rememberWindowState(width = 412.dp, height = 859.dp)) {
        App(AnpiApi(server), employee)
    }
}
