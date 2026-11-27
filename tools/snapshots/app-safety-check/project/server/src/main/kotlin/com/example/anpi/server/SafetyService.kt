package com.example.anpi.server

import com.example.anpi.AlertRule
import com.example.anpi.Answer
import com.example.anpi.AnswerRequest
import com.example.anpi.CheckView
import com.example.anpi.Employee
import com.example.anpi.Organization
import com.example.anpi.QuakeReport
import com.example.anpi.ReminderPolicy
import com.example.anpi.StartResult
import com.example.anpi.Tally
import com.example.anpi.TallyMessage
import com.example.anpi.shindoLabel
import kotlinx.coroutines.flow.MutableStateFlow
import org.slf4j.LoggerFactory

/** 安否確認：地震情報で開始 → 回答 → 集計（管理画面へ）→ 未回答の人に再通知 */
class SafetyService(
    private val org: Organization,
    private val clock: DevClock,
    private val rule: AlertRule = AlertRule(),
    private val reminders: ReminderPolicy = ReminderPolicy(),
) {
    private val log = LoggerFactory.getLogger("SafetyService")

    private class Check(val id: Int, val report: QuakeReport, val hits: List<AlertRule.Hit>, val targets: List<Employee>, val startedAt: Long) {
        var reminders = 0
    }

    private var check: Check? = null
    private var nextId = 1
    private val answers = mutableListOf<Answer>() // 回答の記録（変更も 1 件ずつ残す）

    /** 管理画面に送る集計（変わるたびに WebSocket で） */
    val tally = MutableStateFlow<TallyMessage?>(null)

    @Synchronized
    fun onQuake(report: QuakeReport): StartResult {
        log.info("{}を受信：{}・震度の地域 {}", report.title, report.targetTime, report.areas.size)
        val hits = rule.hits(report, org.offices)
        if (hits.isEmpty()) {
            log.info("拠点のある地域は震度5弱未満：安否確認は始めない")
            return StartResult(started = false)
        }
        val targets = org.employeesAt(hits.map { it.office.id }.toSet())
        val c = Check(nextId++, report, hits, targets, clock.now())
        check = c
        answers.clear()
        log.info("安否確認 #{} を開始：{}", c.id, hits.joinToString("・") { "${it.office.name}（${it.area.name} ${shindoLabel(it.area.maxInt)}）" })
        log.info("対象 {} 人に通知を送信（開発中はログだけ）", targets.size)
        publish()
        return StartResult(true, c.id, hits.map { it.office.name }, targets.size)
    }

    @Synchronized
    fun viewFor(employeeId: String): CheckView? {
        val c = check ?: return null
        val me = c.targets.firstOrNull { it.id == employeeId } ?: return null
        val hit = c.hits.first { it.office.id == org.officeOf(me.departmentId)?.id }
        return CheckView(c.id, hit.area.name, shindoLabel(hit.area.maxInt), c.report.targetTime, hit.office.name,
            answers.lastOrNull { it.employeeId == employeeId })
    }

    @Synchronized
    fun answer(checkId: Int, req: AnswerRequest): CheckView? {
        val c = check?.takeIf { it.id == checkId } ?: return null
        if (c.targets.none { it.id == req.employeeId }) return null
        answers += Answer(req.employeeId, req.condition, req.canWork, req.comment, clock.now())
        log.info("回答 {}：{}・{}", req.employeeId, req.condition.label, if (req.canWork) "出社できる" else "出社できない")
        publish()
        return viewFor(req.employeeId)
    }

    /** 再通知：時刻が来ていたら、まだ回答していない人に送る */
    @Synchronized
    fun remindIfDue() {
        val c = check ?: return
        val next = reminders.next(c.startedAt, c.reminders) ?: return
        if (clock.now() < next) return
        val pending = c.targets.filter { e -> answers.none { it.employeeId == e.id } }
        c.reminders++
        log.info("再通知 {} 回目：未回答の {} 人に送信", c.reminders, pending.size)
        publish()
    }

    private fun publish() {
        val c = check ?: return
        tally.value = TallyMessage(c.id, "${c.report.title}（${c.hits.joinToString("・") { it.office.name }}）", c.startedAt,
            Tally.of(org, c.targets, answers), c.reminders, reminders.next(c.startedAt, c.reminders), clock.now())
    }
}
