package com.example.anpi

import kotlinx.serialization.Serializable

@Serializable
data class Count(val targets: Int, val answered: Int, val safe: Int, val minor: Int, val serious: Int, val canWork: Int)

@Serializable
data class TallyRow(val departmentId: String, val name: String, val depth: Int, val count: Count)

/** 部署ごとの集計：部署の木の順に、1 行ずつ（いちばん上の行が全体） */
object Tally {

    fun of(org: Organization, targets: List<Employee>, answers: List<Answer>): List<TallyRow> {
        val latest = answers.groupBy { it.employeeId }.mapValues { (_, list) -> list.maxBy { it.at } } // 変更したら、最新の回答だけ
        val rows = mutableListOf<TallyRow>()
        fun visit(d: Department, depth: Int) {
            val ids = org.subtree(d.id).map { it.id }.toSet() // 下の部署の人も含めて
            val members = targets.filter { it.departmentId in ids }
            val mine = members.mapNotNull { latest[it.id] }
            rows += TallyRow(d.id, d.name, depth, count(members.size, mine))
            org.children(d.id).forEach { visit(it, depth + 1) }
        }
        org.children(null).forEach { visit(it, 0) }
        return rows
    }

    private fun count(targets: Int, answers: List<Answer>) = Count(
        targets = targets,
        answered = answers.size,
        safe = answers.count { it.condition == Condition.SAFE },
        minor = answers.count { it.condition == Condition.MINOR },
        serious = answers.count { it.condition == Condition.SERIOUS },
        canWork = answers.count { it.canWork },
    )
}
