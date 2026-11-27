package com.example.anpi

import kotlin.test.Test
import kotlin.test.assertEquals

class AlertRuleTest {

    private val offices = listOf(
        Office("hq", "本社", "350"),           // 東京都２３区
        Office("numazu", "沼津営業所", "441"),  // 静岡県東部
        Office("shizuoka", "静岡支店", "442"),  // 静岡県中部
        Office("hamamatsu", "浜松営業所", "443"), // 静岡県西部
        Office("ina", "伊那工場", "422"),       // 長野県南部
    )

    // 気象庁のサンプル電文（震度速報）の震度：静岡県中部・西部 6弱、東部 5強、長野県南部 5弱、東京都２３区 4
    private val report = QuakeReport(
        eventId = "20090811050711", title = "震度速報", headline = "", targetTime = "2009-08-11T05:07:00+09:00",
        areas = listOf(
            AreaIntensity("442", "静岡県中部", "6-"), AreaIntensity("443", "静岡県西部", "6-"),
            AreaIntensity("441", "静岡県東部", "5+"), AreaIntensity("422", "長野県南部", "5-"),
            AreaIntensity("350", "東京都２３区", "4"),
        ),
    )

    @Test
    fun `震度5弱以上の地域の拠点が対象になる`() {
        val hits = AlertRule().hits(report, offices).map { it.office.name }
        assertEquals(listOf("沼津営業所", "静岡支店", "浜松営業所", "伊那工場"), hits)
    }
}
