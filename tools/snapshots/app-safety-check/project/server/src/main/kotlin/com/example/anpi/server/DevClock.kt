package com.example.anpi.server

import java.time.OffsetDateTime

/** 時計：開発中は ANPI_CLOCK（ISO 8601）から始めて、POST /dev/clock で進められる（再通知の確認用） */
class DevClock(private var offset: Long = 0, val dev: Boolean = false) {

    fun now(): Long = System.currentTimeMillis() + offset

    fun set(at: Long) {
        offset = at - System.currentTimeMillis()
    }

    companion object {
        fun fromEnv(): DevClock {
            val at = System.getenv("ANPI_CLOCK") ?: return DevClock()
            return DevClock(OffsetDateTime.parse(at).toInstant().toEpochMilli() - System.currentTimeMillis(), dev = true)
        }
    }
}
