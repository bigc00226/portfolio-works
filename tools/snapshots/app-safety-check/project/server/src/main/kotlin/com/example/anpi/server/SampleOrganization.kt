package com.example.anpi.server

import com.example.anpi.Department
import com.example.anpi.Employee
import com.example.anpi.Office
import com.example.anpi.Organization

/** 開発用の組織（架空の会社「みほん電機」）：拠点は地震情報の細分区域のコードで */
fun sampleOrganization(): Organization {
    val offices = listOf(
        Office("hq", "本社", "350"),              // 東京都２３区
        Office("yokohama", "横浜営業所", "360"),  // 神奈川県東部
        Office("numazu", "沼津営業所", "441"),    // 静岡県東部
        Office("shizuoka", "静岡支店", "442"),    // 静岡県中部
        Office("hamamatsu", "浜松営業所", "443"), // 静岡県西部
        Office("ina", "伊那工場", "422"),         // 長野県南部
    )
    val departments = listOf(
        Department("honsha", "本社", officeId = "hq"),
        Department("soumu", "総務部", parentId = "honsha"),
        Department("eigyo", "営業本部", parentId = "honsha"),
        Department("higashi", "東日本営業部", parentId = "eigyo"),
        Department("numazu-d", "沼津営業所", parentId = "higashi", officeId = "numazu"),
        Department("yokohama-d", "横浜営業所", parentId = "higashi", officeId = "yokohama"),
        Department("chubu", "中部営業部", parentId = "eigyo"),
        Department("shizuoka-d", "静岡支店", parentId = "chubu", officeId = "shizuoka"),
        Department("hamamatsu-d", "浜松営業所", parentId = "chubu", officeId = "hamamatsu"),
        Department("seizo", "製造本部", parentId = "honsha"),
        Department("ina-d", "伊那工場", parentId = "seizo", officeId = "ina"),
        Department("seizo1", "製造一課", parentId = "ina-d"),
        Department("hinshitsu", "品質管理課", parentId = "ina-d"),
    )
    // 社員番号は E1001 から、部署ごとの人数で
    val sizes = listOf("soumu" to 6, "numazu-d" to 6, "yokohama-d" to 7, "shizuoka-d" to 8, "hamamatsu-d" to 5,
        "ina-d" to 2, "seizo1" to 9, "hinshitsu" to 4)
    var n = 1001
    val employees = sizes.flatMap { (dept, count) -> List(count) { Employee("E${n++}", dept) } }
    return Organization(offices, departments, employees)
}
