package com.example.anpi

import kotlinx.serialization.Serializable

/** アプリに見せる安否確認：地震の情報と、自分の回答（最新） */
@Serializable
data class CheckView(
    val checkId: Int,
    val area: String,      // 自分の拠点の地域
    val shindo: String,    // その地域の震度
    val quakeTime: String, // 地震の時刻（気象庁の電文の時刻）
    val office: String,
    val answer: Answer? = null,
)

@Serializable
data class AnswerRequest(val employeeId: String, val condition: Condition, val canWork: Boolean, val comment: String = "")

@Serializable
data class StartResult(val started: Boolean, val checkId: Int? = null, val offices: List<String> = emptyList(), val targets: Int = 0)

/** 管理画面に WebSocket で送る集計 */
@Serializable
data class TallyMessage(
    val checkId: Int,
    val title: String,
    val startedAt: Long,
    val rows: List<TallyRow>,
    val reminders: Int,
    val nextReminder: Long?,
    val updatedAt: Long,
)
