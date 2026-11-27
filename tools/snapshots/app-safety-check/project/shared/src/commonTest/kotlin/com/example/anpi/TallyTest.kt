package com.example.anpi

import kotlin.test.Test
import kotlin.test.assertEquals

class TallyTest {

    // 本社 ─ 営業本部 ─ 中部営業部 ─ 静岡支店（3 人）・浜松営業所（2 人）
    private val org = Organization(
        offices = listOf(Office("shizuoka", "静岡支店", "442"), Office("hamamatsu", "浜松営業所", "443")),
        departments = listOf(
            Department("honsha", "本社"),
            Department("eigyo", "営業本部", parentId = "honsha"),
            Department("chubu", "中部営業部", parentId = "eigyo"),
            Department("shizuoka-d", "静岡支店", parentId = "chubu", officeId = "shizuoka"),
            Department("hamamatsu-d", "浜松営業所", parentId = "chubu", officeId = "hamamatsu"),
        ),
        employees = listOf(
            Employee("E1", "shizuoka-d"), Employee("E2", "shizuoka-d"), Employee("E3", "shizuoka-d"),
            Employee("E4", "hamamatsu-d"), Employee("E5", "hamamatsu-d"),
        ),
    )
    private val targets = org.employees

    private fun row(rows: List<TallyRow>, id: String) = rows.first { it.departmentId == id }.count

    @Test
    fun `営業所ごとに回答を数える`() {
        val answers = listOf(
            Answer("E1", Condition.SAFE, canWork = true, at = 1),
            Answer("E2", Condition.MINOR, canWork = false, at = 2),
        )
        val shizuoka = row(Tally.of(org, targets, answers), "shizuoka-d")
        assertEquals(Count(targets = 3, answered = 2, safe = 1, minor = 1, serious = 0, canWork = 1), shizuoka)
    }

    @Test
    fun `上の部署には下の部署の人も入る`() {
        val rows = Tally.of(org, targets, listOf(Answer("E4", Condition.SAFE, canWork = true, at = 1)))
        assertEquals(5, row(rows, "honsha").targets)
        assertEquals(5, row(rows, "eigyo").targets)
        assertEquals(1, row(rows, "chubu").answered)
    }

    @Test
    fun `回答を変えても1人は1件として数える`() {
        val answers = listOf(
            Answer("E1", Condition.SAFE, canWork = true, at = 1),
            Answer("E1", Condition.MINOR, canWork = false, at = 2), // あとから変更
        )
        val shizuoka = row(Tally.of(org, targets, answers), "shizuoka-d")
        assertEquals(1, shizuoka.answered)
        assertEquals(1, shizuoka.minor)
        assertEquals(0, shizuoka.safe)
    }
}
