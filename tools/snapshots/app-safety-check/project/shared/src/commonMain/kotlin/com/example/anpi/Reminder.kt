package com.example.anpi

/** 未回答の人への再通知：開始から 30 分ごとに、3 回まで */
class ReminderPolicy(private val intervalMinutes: Int = 30, private val max: Int = 3) {

    /** 次の再通知の時刻（もう送らないなら null） */
    fun next(startedAt: Long, sent: Int): Long? =
        if (sent >= max) null else startedAt + (sent + 1) * intervalMinutes * 60_000L
}
