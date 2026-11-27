package com.example.anpi.server

import com.example.anpi.AreaIntensity
import com.example.anpi.QuakeReport
import org.w3c.dom.Element
import java.io.ByteArrayInputStream
import javax.xml.parsers.DocumentBuilderFactory

/** 気象庁 防災情報 XML（震度速報・震源・震度に関する情報）から、地域ごとの最大震度を読む */
object JmaXml {

    fun parse(xml: String): QuakeReport {
        val doc = DocumentBuilderFactory.newInstance().newDocumentBuilder().parse(ByteArrayInputStream(xml.toByteArray()))
        val head = doc.getElementsByTagName("Head").item(0) as Element
        fun text(e: Element, tag: String) = e.getElementsByTagName(tag).item(0)?.textContent?.trim().orEmpty()
        // 地域の震度は Body の Intensity の中だけ（Head の Headline にも Area があるが、震度の値は無い）
        val intensity = doc.getElementsByTagName("Intensity").item(0) as Element?
        val areas = mutableListOf<AreaIntensity>()
        if (intensity != null) {
            val list = intensity.getElementsByTagName("Area")
            for (i in 0 until list.length) {
                val a = list.item(i) as Element
                areas += AreaIntensity(code = text(a, "Code"), name = text(a, "Name"), maxInt = text(a, "MaxInt"))
            }
        }
        return QuakeReport(
            eventId = text(head, "EventID"),
            title = text(head, "Title"),
            headline = text(head.getElementsByTagName("Headline").item(0) as Element, "Text"),
            targetTime = text(head, "TargetDateTime"),
            areas = areas,
        )
    }
}
