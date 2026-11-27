package com.example.anpi.server

import com.example.anpi.AnswerRequest
import io.ktor.http.ContentType
import io.ktor.http.HttpStatusCode
import io.ktor.serialization.kotlinx.json.json
import io.ktor.server.application.Application
import io.ktor.server.application.install
import io.ktor.server.cio.CIO
import io.ktor.server.engine.embeddedServer
import io.ktor.server.plugins.contentnegotiation.ContentNegotiation
import io.ktor.server.request.receive
import io.ktor.server.request.receiveText
import io.ktor.server.response.respond
import io.ktor.server.response.respondText
import io.ktor.server.routing.get
import io.ktor.server.routing.post
import io.ktor.server.routing.routing
import io.ktor.server.websocket.WebSockets
import io.ktor.server.websocket.webSocket
import io.ktor.websocket.Frame
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.filterNotNull
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.serialization.json.Json
import java.time.OffsetDateTime

fun main() {
    embeddedServer(CIO, port = 4725, host = "127.0.0.1", module = Application::module).start(wait = true)
}

fun Application.module() {
    val clock = DevClock.fromEnv()
    val service = SafetyService(sampleOrganization(), clock)
    val json = Json { encodeDefaults = true }
    install(ContentNegotiation) { json(json) }
    install(WebSockets)

    routing {
        // 気象庁の電文（防災情報 XML）：本番は配信を受け取る仕組みから。開発中はサンプルの電文を POST する
        post("/api/jma") { call.respond(service.onQuake(JmaXml.parse(call.receiveText()))) }

        // アプリ：自分への安否確認と、自分の回答
        get("/api/me/{employeeId}") {
            val view = service.viewFor(call.parameters["employeeId"]!!)
            if (view == null) call.respond(HttpStatusCode.NoContent) else call.respond(view)
        }
        post("/api/checks/{id}/answers") {
            val view = service.answer(call.parameters["id"]!!.toInt(), call.receive<AnswerRequest>())
            if (view == null) call.respond(HttpStatusCode.NotFound) else call.respond(view)
        }

        // 管理画面：集計は WebSocket で、回答のたびに届く
        get("/admin") { call.respondText(javaClass.classLoader.getResource("admin.html")!!.readText(), ContentType.Text.Html) }
        webSocket("/ws/tally") {
            service.tally.filterNotNull().collect { send(Frame.Text(json.encodeToString(it))) }
        }

        // 開発用：時計を進める（再通知の確認。ANPI_CLOCK を付けて起動したときだけ）
        if (clock.dev) {
            post("/dev/clock") {
                clock.set(OffsetDateTime.parse(call.receiveText().trim()).toInstant().toEpochMilli())
                call.respondText("ok")
            }
        }
    }

    // 再通知の時刻になったかを、1 秒ごとに確かめる
    launch {
        while (isActive) {
            delay(1000)
            service.remindIfDue()
        }
    }
}
