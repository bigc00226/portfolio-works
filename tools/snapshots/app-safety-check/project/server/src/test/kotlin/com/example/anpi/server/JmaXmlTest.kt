package com.example.anpi.server

import java.io.File
import kotlin.test.Test
import kotlin.test.assertEquals

class JmaXmlTest {

    @Test
    fun `気象庁のサンプル電文から地域ごとの震度を読む`() {
        // 出典：気象庁「防災情報XMLフォーマット」技術資料のサンプル電文（震度速報）
        val report = JmaXml.parse(File("../samples/jma/32-35_07_02_100915_VXSE51.xml").readText())
        assertEquals("震度速報", report.title)
        val byName = report.areas.associate { it.name to it.maxInt }
        assertEquals("6-", byName["静岡県中部"])
        assertEquals("5+", byName["静岡県東部"])
        assertEquals("5-", byName["長野県南部"])
        assertEquals("4", byName["東京都２３区"])
    }
}
