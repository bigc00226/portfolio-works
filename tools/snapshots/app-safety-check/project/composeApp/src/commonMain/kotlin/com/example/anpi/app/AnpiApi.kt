package com.example.anpi.app

import com.example.anpi.AnswerRequest
import com.example.anpi.CheckView
import io.ktor.client.HttpClient
import io.ktor.client.call.body
import io.ktor.client.plugins.contentnegotiation.ContentNegotiation
import io.ktor.client.request.get
import io.ktor.client.request.post
import io.ktor.client.request.setBody
import io.ktor.http.ContentType
import io.ktor.http.HttpStatusCode
import io.ktor.http.contentType
import io.ktor.serialization.kotlinx.json.json

/** サーバーの API（Ktor クライアント） */
class AnpiApi(private val baseUrl: String) {

    private val client = HttpClient { install(ContentNegotiation) { json() } }

    /** 自分への安否確認（なければ null） */
    suspend fun current(employeeId: String): CheckView? {
        val res = client.get("$baseUrl/api/me/$employeeId")
        return if (res.status == HttpStatusCode.NoContent) null else res.body()
    }

    suspend fun answer(checkId: Int, req: AnswerRequest): CheckView =
        client.post("$baseUrl/api/checks/$checkId/answers") {
            contentType(ContentType.Application.Json)
            setBody(req)
        }.body()
}
