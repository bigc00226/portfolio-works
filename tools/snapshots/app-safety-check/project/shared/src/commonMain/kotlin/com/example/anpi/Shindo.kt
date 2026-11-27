package com.example.anpi

/**
 * 震度階級（気象庁）。防災情報 XML の MaxInt は "1"〜"4"・"5-"・"5+"・"6-"・"6+"・"7"。
 * 文字列のまま比べると "5+"（5強）が "5-"（5弱）より小さくなるので、強さは enum の順番で比べる
 */
enum class Shindo(val code: String, val label: String) {
    ONE("1", "震度1"), TWO("2", "震度2"), THREE("3", "震度3"), FOUR("4", "震度4"),
    FIVE_LOWER("5-", "震度5弱"), FIVE_UPPER("5+", "震度5強"),
    SIX_LOWER("6-", "震度6弱"), SIX_UPPER("6+", "震度6強"), SEVEN("7", "震度7");

    companion object {
        fun of(code: String): Shindo = entries.firstOrNull { it.code == code } ?: error("震度のコードが不明です：$code")
    }
}

/** 震度の表示 */
fun shindoLabel(code: String): String = Shindo.of(code).label
