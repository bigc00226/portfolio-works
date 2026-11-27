package com.example.anpi

import kotlinx.serialization.Serializable

/** 拠点：どの地域にあるか（地震情報の細分区域のコード。例：442 静岡県中部） */
@Serializable
data class Office(val id: String, val name: String, val areaCode: String)

/** 部署：親の部署（なければ最上位）と拠点（なければ親の部署の拠点） */
@Serializable
data class Department(val id: String, val name: String, val parentId: String? = null, val officeId: String? = null)

@Serializable
data class Employee(val id: String, val departmentId: String)

/** 地震情報の地域ごとの最大震度（防災情報 XML の Body/Intensity/Observation/Pref/Area） */
@Serializable
data class AreaIntensity(val code: String, val name: String, val maxInt: String)

@Serializable
data class QuakeReport(
    val eventId: String,
    val title: String,      // 震度速報 など
    val headline: String,
    val targetTime: String, // 地震の発生（観測）時刻
    val areas: List<AreaIntensity>,
)

/** 安否の回答 */
@Serializable
enum class Condition(val label: String) { SAFE("無事"), MINOR("軽傷"), SERIOUS("重傷") }

@Serializable
data class Answer(
    val employeeId: String,
    val condition: Condition,
    val canWork: Boolean, // 出社できる
    val comment: String = "",
    val at: Long,         // 回答した時刻（ミリ秒）
)
