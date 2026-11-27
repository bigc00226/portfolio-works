package com.example.anpi

/** 安否確認を始める条件：拠点のある地域（地震情報の細分区域）で、震度 5 弱以上 */
class AlertRule(private val threshold: Shindo = Shindo.FIVE_LOWER) {

    data class Hit(val office: Office, val area: AreaIntensity)

    fun hits(report: QuakeReport, offices: List<Office>): List<Hit> = offices.mapNotNull { office ->
        val area = report.areas.firstOrNull { it.code == office.areaCode } ?: return@mapNotNull null
        if (Shindo.of(area.maxInt) >= threshold) Hit(office, area) else null // 震度の強さで比べる（enum の順番）
    }
}
