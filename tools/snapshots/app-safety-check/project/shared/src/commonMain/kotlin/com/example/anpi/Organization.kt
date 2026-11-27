package com.example.anpi

/** 会社の組織：拠点・部署の木・社員 */
class Organization(val offices: List<Office>, val departments: List<Department>, val employees: List<Employee>) {

    private val byId = departments.associateBy { it.id }

    fun department(id: String): Department = byId.getValue(id)

    /** すぐ下の部署（登録順） */
    fun children(parentId: String?): List<Department> = departments.filter { it.parentId == parentId }

    /** 部署と、その下の部署すべて */
    fun subtree(id: String): List<Department> = listOf(department(id)) + children(id).flatMap { subtree(it.id) }

    /** 部署の拠点：自分に無ければ、親の部署の拠点 */
    fun officeOf(departmentId: String): Office? {
        var d: Department? = byId[departmentId]
        while (d != null) {
            d.officeId?.let { id -> return offices.first { it.id == id } }
            d = d.parentId?.let { byId[it] }
        }
        return null
    }

    /** 拠点の社員（安否確認の対象） */
    fun employeesAt(officeIds: Set<String>): List<Employee> = employees.filter { officeOf(it.departmentId)?.id in officeIds }
}
