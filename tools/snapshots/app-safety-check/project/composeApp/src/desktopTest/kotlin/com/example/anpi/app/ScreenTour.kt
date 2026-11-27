package com.example.anpi.app

import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.graphics.toAwtImage
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTextClearance
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.runDesktopComposeUiTest
import androidx.compose.ui.unit.Density
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.put
import org.junit.Assume.assumeTrue
import java.io.File
import javax.imageio.ImageIO
import kotlin.test.Test

/**
 * 画面の確認：起動中のサーバー（-Panpi.server）につないで、社員 E1023 として本物の操作（タップ・入力）をしながら、
 * 画面を 1 枚ずつ PNG に書き出す（412 × 859 dp を 2 倍で）。押せる部品の位置は screens.json に
 *   gradlew :composeApp:desktopTest --tests "*ScreenTour*" -Panpi.screens=<フォルダー> -Panpi.phase=answer|change
 */
@OptIn(ExperimentalTestApi::class)
class ScreenTour {

    private val out = System.getProperty("anpi.screens")?.let(::File)
    private val server = System.getProperty("anpi.server") ?: "http://localhost:4725"
    private val shots = linkedMapOf<String, JsonObject>()

    @Test
    fun tour() {
        assumeTrue("-Panpi.screens=<フォルダー> を付けたときだけ", out != null)
        out!!.mkdirs()
        val phase = System.getProperty("anpi.phase") ?: "answer"
        runDesktopComposeUiTest(width = 824, height = 1718) {
            setContent { CompositionLocalProvider(LocalDensity provides Density(2f, 1f)) { App(AnpiApi(server), "E1023") } }
            if (phase == "answer") {
                waitText("回答する"); shot("home")
                click("回答する"); shot("form")
                click("無事"); click("出社できる")
                onNodeWithTag("comment").performTextInput("自宅も家族も無事です。明日は通常どおり出社します")
                shot("form-filled")
                click("送信"); waitText("回答しました"); shot("done")
            } else {
                waitText("回答を変更する"); shot("home-answered")
                click("回答を変更する"); shot("change")
                click("軽傷"); click("出社できない")
                onNodeWithTag("comment").performTextClearance()
                onNodeWithTag("comment").performTextInput("片付けで手を切りました。病院に寄るので、出社は明日の朝に連絡します")
                shot("change-filled")
                click("送信"); waitText("回答しました"); shot("done-changed")
            }
        }
        val file = File(out, "screens.json")
        val old = if (file.exists()) Json.parseToJsonElement(file.readText()).jsonObject else JsonObject(emptyMap())
        file.writeText(Json { prettyPrint = true }.encodeToString(JsonObject.serializer(), JsonObject(old + shots)))
    }

    private fun ComposeUiTest.click(text: String) {
        onNodeWithText(text).performClick()
        waitForIdle()
    }

    private fun ComposeUiTest.waitText(text: String) =
        waitUntil(timeoutMillis = 20_000) { onAllNodesWithText(text).fetchSemanticsNodes().isNotEmpty() }

    /** 画面を PNG に、押せる部品（クリック・入力）の位置を dp で */
    private fun ComposeUiTest.shot(key: String) {
        waitForIdle()
        val img = onRoot().captureToImage().toAwtImage()
        ImageIO.write(img, "png", File(out, "$key.png"))
        val hex = { y: Int -> "#%06x".format(img.getRGB(img.width / 2, y) and 0xffffff) }
        val regions = buildJsonArray {
            for (n in (onAllNodes(hasClickAction()).fetchSemanticsNodes() + onAllNodes(hasSetTextAction()).fetchSemanticsNodes())) {
                val label = n.config.getOrNull(SemanticsProperties.Text)?.joinToString(" ") { it.text }
                    ?: n.config.getOrNull(SemanticsProperties.TestTag) ?: continue
                val b = n.boundsInRoot
                add(buildJsonObject {
                    put("label", label)
                    put("r", buildJsonArray { listOf(b.left, b.top, b.width, b.height).forEach { add(kotlinx.serialization.json.JsonPrimitive(Math.round(it / 2f))) } })
                })
            }
        }
        shots[key] = buildJsonObject {
            put("w", img.width / 2); put("h", img.height / 2)
            put("regions", regions)
            put("edges", buildJsonObject { put("top", hex(1)); put("bottom", hex(img.height - 2)) })
        }
        println("SCREEN $key ${img.width}x${img.height} regions=${regions.size}")
    }
}
