package com.example.anpi.app

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedCard
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.RadioButton
import androidx.compose.material3.RadioButtonDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.anpi.AnswerRequest
import com.example.anpi.CheckView
import com.example.anpi.Condition
import kotlinx.coroutines.launch

private val Colors = lightColorScheme(
    primary = Color(0xFFC62828), onPrimary = Color.White,
    primaryContainer = Color(0xFFFFE3DF), onPrimaryContainer = Color(0xFF5F0B07),
    secondaryContainer = Color(0xFFDDF0DE), onSecondaryContainer = Color(0xFF1B5E20),
    background = Color(0xFFF6F3F2), surface = Color.White,
)

private enum class Screen { HOME, ANSWER, DONE }

/** 社員のアプリ：安否確認の依頼 → 回答 → 回答しました（あとから変更もできる） */
@Composable
fun App(api: AnpiApi, employeeId: String) {
    MaterialTheme(colorScheme = Colors) {
        var check by remember { mutableStateOf<CheckView?>(null) }
        var loaded by remember { mutableStateOf(false) }
        var screen by remember { mutableStateOf(Screen.HOME) }
        val scope = rememberCoroutineScope()
        LaunchedEffect(employeeId) {
            check = api.current(employeeId)
            loaded = true
        }
        Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
            val c = check
            when {
                !loaded -> Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) { Text("読み込み中…") }
                c == null -> Message("安否確認の依頼はありません")
                screen == Screen.ANSWER -> AnswerScreen(c, onBack = { screen = Screen.HOME }) { condition, canWork, comment ->
                    scope.launch {
                        check = api.answer(c.checkId, AnswerRequest(employeeId, condition, canWork, comment))
                        screen = Screen.DONE
                    }
                }
                screen == Screen.DONE -> DoneScreen(c, onChange = { screen = Screen.ANSWER })
                else -> HomeScreen(employeeId, c, onAnswer = { screen = Screen.ANSWER })
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun TopBar(title: String, onBack: (() -> Unit)? = null) {
    TopAppBar(
        title = { Text(title, fontWeight = FontWeight.Bold) },
        navigationIcon = { if (onBack != null) TextButton(onClick = onBack) { Text("戻る", color = Color.White) } },
        colors = TopAppBarDefaults.topAppBarColors(containerColor = MaterialTheme.colorScheme.primary, titleContentColor = Color.White),
    )
}

@Composable
private fun Message(text: String) {
    Scaffold(topBar = { TopBar("安否確認") }) { pad ->
        Box(Modifier.padding(pad).fillMaxSize(), contentAlignment = Alignment.Center) { Text(text) }
    }
}

/** "2009-08-11T05:07:00+09:00" → "2009/08/11 05:07" */
private fun shortTime(iso: String) = iso.take(16).replace('-', '/').replace('T', ' ')

private fun workLabel(canWork: Boolean) = if (canWork) "出社できる" else "出社できない"

@Composable
private fun HomeScreen(employeeId: String, c: CheckView, onAnswer: () -> Unit) {
    Scaffold(topBar = { TopBar("安否確認") }) { pad ->
        Column(Modifier.padding(pad).padding(16.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
            Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.primaryContainer)) {
                Column(Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text("地震による安否確認", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.primary)
                    Text("${c.area}で${c.shindo}", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
                    Text("${shortTime(c.quakeTime)} ころ・${c.office}", style = MaterialTheme.typography.bodyMedium)
                    val a = c.answer
                    Text(if (a == null) "あなたの安否を回答してください。" else "回答済み：${a.condition.label}・${workLabel(a.canWork)}",
                        style = MaterialTheme.typography.bodyLarge, modifier = Modifier.padding(top = 6.dp))
                    Button(onClick = onAnswer, modifier = Modifier.fillMaxWidth().height(52.dp).padding(top = 4.dp)) {
                        Text(if (a == null) "回答する" else "回答を変更する", style = MaterialTheme.typography.titleMedium)
                    }
                }
            }
            Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text("社員番号 $employeeId", style = MaterialTheme.typography.bodyMedium)
                    Text("回答はあとから変更できます。状況が変わったら、もう一度回答してください。",
                        style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
        }
    }
}

@Composable
private fun AnswerScreen(c: CheckView, onBack: () -> Unit, onSend: (Condition, Boolean, String) -> Unit) {
    var condition by remember { mutableStateOf(c.answer?.condition) }
    var canWork by remember { mutableStateOf(c.answer?.canWork) }
    var comment by remember { mutableStateOf(c.answer?.comment ?: "") }
    var sending by remember { mutableStateOf(false) }
    Scaffold(topBar = { TopBar("安否の回答", onBack) }) { pad ->
        Column(
            Modifier.padding(pad).padding(16.dp).verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Text("あなたの状態", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
            ConditionOption(Condition.SAFE, "けがはありません", condition == Condition.SAFE) { condition = Condition.SAFE }
            ConditionOption(Condition.MINOR, "手当てが必要なけががあります", condition == Condition.MINOR) { condition = Condition.MINOR }
            ConditionOption(Condition.SERIOUS, "動けない・助けが必要です", condition == Condition.SERIOUS) { condition = Condition.SERIOUS }
            Text("出社", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, modifier = Modifier.padding(top = 6.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                FilterChip(selected = canWork == true, onClick = { canWork = true }, label = { Text("出社できる") })
                FilterChip(selected = canWork == false, onClick = { canWork = false }, label = { Text("出社できない") })
            }
            OutlinedTextField(
                value = comment, onValueChange = { comment = it }, label = { Text("コメント（任意）") }, minLines = 3,
                modifier = Modifier.fillMaxWidth().testTag("comment"),
            )
            Button(
                onClick = { sending = true; onSend(condition!!, canWork!!, comment.trim()) },
                enabled = condition != null && canWork != null && !sending,
                modifier = Modifier.fillMaxWidth().height(52.dp),
            ) { Text("送信", style = MaterialTheme.typography.titleMedium) }
        }
    }
}

@Composable
private fun ConditionOption(cond: Condition, note: String, selected: Boolean, onClick: () -> Unit) {
    val color = when (cond) {
        Condition.SAFE -> Color(0xFF2E7D32)
        Condition.MINOR -> Color(0xFFEF6C00)
        Condition.SERIOUS -> Color(0xFFC62828)
    }
    OutlinedCard(
        onClick = onClick, modifier = Modifier.fillMaxWidth(),
        border = BorderStroke(if (selected) 2.dp else 1.dp, if (selected) color else MaterialTheme.colorScheme.outlineVariant),
    ) {
        Row(Modifier.padding(horizontal = 8.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
            RadioButton(selected = selected, onClick = onClick, colors = RadioButtonDefaults.colors(selectedColor = color))
            Column {
                Text(cond.label, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold,
                    color = if (selected) color else MaterialTheme.colorScheme.onSurface)
                Text(note, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
    }
}

@Composable
private fun DoneScreen(c: CheckView, onChange: () -> Unit) {
    val a = c.answer ?: return
    Scaffold(topBar = { TopBar("安否確認") }) { pad ->
        Column(Modifier.padding(pad).padding(16.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
            Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.secondaryContainer)) {
                Column(Modifier.padding(20.dp).fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text("回答しました", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.onSecondaryContainer)
                    Text("${a.condition.label}・${workLabel(a.canWork)}", style = MaterialTheme.typography.titleMedium)
                    if (a.comment.isNotBlank()) Text("「${a.comment}」", style = MaterialTheme.typography.bodyMedium)
                    Text("${c.area}（${c.shindo}）の安否確認・会社の集計に届きました", style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
            OutlinedButton(onClick = onChange, modifier = Modifier.fillMaxWidth().height(48.dp)) { Text("回答を変更する") }
            Text("状況が変わったら、何度でも変更できます。", style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}
